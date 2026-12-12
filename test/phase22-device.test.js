import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyGameDevice,allowedGameDirection,gameDirection} from '../web/device-profile.js';

test('22-E classification uses stable device identity, not viewport or touch alone',()=>{
 const safari='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
 const cases=[
  [{userAgent:'Mozilla (iPhone; CPU iPhone OS 18_0 like Mac OS X)'},'phone'],
  [{userAgent:'Mozilla (Linux; Android 14; Pixel) AppleWebKit Chrome/130 Mobile Safari/537.36'},'phone'],
  [{userAgent:'Mozilla (iPad; CPU OS 18_0 like Mac OS X)'},'tablet'],
  [{userAgent:safari,platform:'MacIntel',maxTouchPoints:5},'tablet'],
  [{userAgent:safari,platform:'MacIntel',maxTouchPoints:0},'computer'],
  [{userAgent:'Mozilla (Linux; Android 14; Pixel Tablet) AppleWebKit Chrome/130 Safari/537.36'},'tablet'],
  [{userAgent:'Mozilla (Linux; Android 14; device)',userAgentData:{platform:'Android',mobile:false}},'tablet'],
  [{userAgent:'Mozilla (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36',platform:'Win32',maxTouchPoints:10},'computer'],
  [{userAgent:'Mozilla (X11; Linux x86_64)',maxTouchPoints:4},'computer'],
  [{userAgent:safari.replace('Version/18.0','Chrome/130.0'),platform:'MacIntel',maxTouchPoints:5},'computer'],
  [{},'computer'],
 ];
 for(const [data,expected] of cases){
  const profile=classifyGameDevice(data);
  assert.equal(profile.kind,expected);
  assert.equal(profile.background,expected==='phone'?'mobile':'desktop');
  assert.equal(profile.interface,expected==='phone'?'phone':'desktop');
  assert.equal(classifyGameDevice({...data,width:320,height:640,zoom:1.5,orientation:'portrait'}),profile);
  assert.equal(allowedGameDirection(profile,'portrait'),expected!=='tablet');
  assert.equal(allowedGameDirection(profile,'landscape'),expected!=='phone');
 }
});

test('physical direction comes first even when split view or software keyboard changes the viewport',()=>{
 assert.equal(gameDirection({screenType:'portrait-secondary',legacyAngle:90,viewportLandscape:true}),'portrait');
 assert.equal(gameDirection({screenType:'landscape-primary',viewportLandscape:false}),'landscape');
 assert.equal(gameDirection({legacyAngle:-90,viewportLandscape:false}),'landscape');
 assert.equal(gameDirection({legacyAngle:180,viewportLandscape:true}),'portrait');
 assert.equal(gameDirection({viewportLandscape:true}),'landscape');
 assert.equal(gameDirection({viewportLandscape:false}),'portrait');
});
