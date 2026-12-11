const {test}=require('node:test');
const assert=require('node:assert/strict');
test('plugin command preserves owner and observes asynchronous errors',async()=>{
    const {runPluginCommand}=require(process.env.RAIKIRI_COMMAND_MODULE || '../src/api/plugin-command.ts');
    let called='';const plugins=[{name:'wrong',commands:[{langKey:'same',callback:()=>{called='wrong';}}]},{name:'right',commands:[{langKey:'same',callback:async()=>{called='right';}}]}];
    assert.equal((await runPluginCommand(plugins,'right','same')).ok,true);assert.equal(called,'right');
    plugins[1].commands[0].callback=async()=>{throw Error('async failed');};
    assert.equal((await runPluginCommand(plugins,'right','same')).ok,false);
    assert.equal((await runPluginCommand(plugins,'missing','same')).ok,false);
});
