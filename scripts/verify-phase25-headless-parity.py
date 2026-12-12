"""Short exact-runtime prototype versus the native Worker/IndexedDB path.

Requires Node 24 and Chromium/Playwright. Uses a blank, isolated browser page
and never opens real game storage. Hard cap: eight accepted first-slot
requests, one duplicate, one export, and 30 seconds; no date updates.
"""
import json
import os
import signal
import subprocess
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
CASE = 'test/support/phase25-headless-case.mjs'
DOCUMENT = b'<!DOCTYPE html><meta charset="utf-8"><title>Isolated no-render transaction proof</title><link rel="icon" href="data:,">'
MAX_SECONDS = 30


class TestServer(ThreadingHTTPServer):
    request_queue_size = 64


class Handler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def end_headers(self):
        self.send_header('Cache-Control', 'max-age=60')
        super().end_headers()

    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def do_GET(self):
        path = unquote(urlsplit(self.path).path)
        if path == '/':
            self.send_response(200)
            self.send_header('content-type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(DOCUMENT)))
            self.end_headers()
            self.wfile.write(DOCUMENT)
            return
        if path == '/' + CASE or path.startswith(('/src/', '/web/')):
            located = Path(self.translate_path(path)).resolve()
            if located.is_relative_to(ROOT) and located.is_file():
                super().do_GET()
                return
        self.send_error(404)

    def log_message(self, *_):
        pass


def time_up(*_):
    raise TimeoutError('Fixed 30-second parity proof exceeded')


def main():
    cli = os.environ.get('CHROMIUM_BIN')
    if not cli:
        raise ValueError('Set CHROMIUM_BIN to the isolated Chromium executable')
    begin = time.monotonic()
    direct = subprocess.run(
        ['node', '--input-type=module', '-e',
         f'import {{runDirect}} from "./{CASE}"; '
         'const p=await runDirect();console.log(JSON.stringify({...p,node:process.version,maxRSSKiB:process.resourceUsage().maxRSS}));'],
        check=True, capture_output=True, text=True, timeout=12, cwd=ROOT,
    )
    native = json.loads(direct.stdout)
    server = TestServer(('127.0.0.1', 0), Handler)
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=cli, timeout=6000,
                                                  args=['--no-sandbox', '--disable-dev-shm-usage'])
            context = browser.new_context(service_workers='block')
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='load', timeout=6000)
            result = page.evaluate("""async () => {
              const begin=performance.now();
              const {CASE,freshOpening,assertBoundary,nextBoundedRequest,boundaryProof,encodedProof}
               =await import('/test/support/phase25-headless-case.mjs');
              // One warmed module instance; onmessage still creates and closes
              // the real persisted session for every individual transaction.
              const worker=new Worker('/web/progress-worker.js',{type:'module'});
              const timingsMs=[];
              async function call(data) {
                const kind=data.request?.operations[0]?.type??Object.keys(data)[0];
                if(performance.now()-begin>21500)throw Error('Worker-side time cap before '+kind);
                const start=performance.now();
                try {
                  return await new Promise((resolve,reject)=>{
                    const timeout=setTimeout(()=>reject(Error('Worker response time cap: '+kind)),6500);
                    worker.onmessage=({data:result})=>{
                      clearTimeout(timeout);
                      result.ok ? resolve(result) : reject(Error(result.code+': '+result.message));
                    };
                    worker.onerror=error=>{clearTimeout(timeout);reject(Error(error.message));};
                    worker.postMessage({slot:1,storySourceBase:location.href,...data});
                  });
                } finally {timingsMs.push({kind,ms:Math.round(performance.now()-start)});}
              }
              let {record,nameMemoryWarning}=await call({initialize:freshOpening()});
              if(nameMemoryWarning)throw Error('The isolated name history failed');
              assertBoundary(record.payload.world,0);
              const bounds=[await boundaryProof(record.payload.world)],requested=[],generations=[record.token.generation];
              let lastRequest,lastPreviousToken;
              for(let i=0;i<CASE.budget;i++){
                const world=record.payload.world;
                lastRequest=nextBoundedRequest(world,i);
                requested.push(lastRequest.operations[0].type);
                lastPreviousToken=record.token;
                ({record}=await call({request:lastRequest,expectedToken:lastPreviousToken}));
                assertBoundary(record.payload.world,i+1);
                if(record.token.generation!==lastPreviousToken.generation+1)throw Error('Unexpected CAS generation change');
                generations.push(record.token.generation);
                bounds.push(await boundaryProof(record.payload.world,lastRequest));
              }
              const retry=await call({request:lastRequest,expectedToken:lastPreviousToken});
              if(JSON.stringify(retry.record.token)!==JSON.stringify(record.token) ||
                (await boundaryProof(retry.record.payload.world,lastRequest)).world!==bounds.at(-1).world)
               throw Error('Duplicate replay wrote an additional generation or changed formal state');
              const {blob}=await call({export:true});
              const encoded=await blob.text();
              const save=JSON.parse(encoded);
              if(save.version!==3||save.postGraduation||save.world.position.date!==CASE.day)throw Error('Not an unsealed v3 opening-slot save');
              worker.terminate();
              return {bounds,requested,final:await encodedProof(encoded),generations,duplicates:1,timingsMs,
               elapsedMs:Math.round(performance.now()-begin),domChildren:document.body.childElementCount};
            }""")
            assert not errors, errors
            assert result['domChildren'] == 0, 'Unexpected rendered game content'
            for key in ('requested', 'bounds', 'final'):
                assert result[key] == native[key], f'Runtime parity mismatch: {key}'
            last = result['bounds'][-1]
            print(json.dumps(dict(
                bounds=len(result['bounds']), accepted=len(result['requested']), duplicateReplays=result['duplicates'],
                operations=result['requested'], generations=result['generations'], seed=25025,
                position=last['position'], personCount=last['personCount'], formalHistoryCount=last['historyCount'],
                numericReceiptCount=last['numericReceiptCount'], node=native['node'], chromium=browser.version,
                directElapsedMs=native['elapsedMs'], directMaxRSSKiB=native['maxRSSKiB'],
                singleCommitsMs=native['singleCommitsMs'], indexedSequenceMs=native['indexedSequenceMs'],
                indexedSequenceParity=native['indexedSequenceParity'],
                nativeWorkerElapsedMs=result['elapsedMs'], nativeWorkerTimingsMs=result['timingsMs'], overallElapsedMs=round(1000*(time.monotonic()-begin)),
                exactV3=result['final'], rngSha256=last['rng'], worldSha256=last['world'],
                rosterSha256=last['roster'], receiptSha256=last['transactions'], pageErrors=errors,
            ), ensure_ascii=False, indent=2))
            context.close()
            browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    signal.signal(signal.SIGALRM, time_up)
    signal.alarm(MAX_SECONDS)
    try:
        main()
    finally:
        signal.alarm(0)
