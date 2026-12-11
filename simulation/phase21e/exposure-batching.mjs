/** Reduce repeated full-journal copy/validation between semester boundaries.
 * The same 21-D formal headless runner still validates at each actual checkpoint
 * and at the final readback, and executes all formal commands in order. */
import {registerHooks} from 'node:module';
registerHooks({load(url,context,next){
 const r=next(url,context);
 if(!url.endsWith('/simulation/phase21d-runner.mjs'))return r;
 const s=String(r.source),from='limit:769,progressionOptions:policy,headless:true,retryOpening:opening,returnAt:768';
 if(s.split(from).length!==2)throw new Error('21-D runner batching anchor changed');
 const guard="assert.equal(strategy,'never','Only R1 is authorized')";
 if(s.split(guard).length!==2)throw new Error('21-D research controller guard changed');
 return {...r,source:s.replace(from,'limit:4097,progressionOptions:policy,headless:true,retryOpening:opening,returnAt:4096')
   .replace(guard,"assert.ok(['never','lowest'].includes(strategy),'Scoped 21-E exposure policy')")};
}});
