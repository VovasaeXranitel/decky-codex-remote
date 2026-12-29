import test from "node:test";
import assert from "node:assert/strict";
import { changed, suggestions, displayPath, patchRows } from "../src/feature-logic.ts";

test("paths are relative only inside the workspace, including Windows",()=>{
  assert.deepEqual(displayPath("C:\\src\\lib\\main.ts","C:/src/"), {name:"main.ts",folder:"lib/"});
  assert.equal(displayPath("/work2/main.py","/work").folder,"/work2/");
  assert.equal(displayPath("file.txt").folder,"");
});
test("file headers and hunk labels are distinct from line changes",()=>{
  const rows=patchRows("update: lib/a.js\r\n--- a/a.js\n+++ b/a.js\n@@ -1 +1 @@\n- a\n+ b\n unchanged");
  assert.deepEqual(rows.map(row=>row.kind),["file","hunk","hunk","hunk","removed","added","context"]);
  assert.equal(rows[0].value,"lib/a.js");
  assert.equal(rows[5].value,"+ b");
});

const row = (status:string, request?:string) => [{id:"1",title:"A",status,request}];

test("no startup, repeated or muted notices",()=>{
  assert.deepEqual(changed([],row("approval"),"all"),[]);
  assert.deepEqual(changed(row("approval"),row("approval"),"attention"),[]);
  assert.deepEqual(changed(row("working"),row("idle"),"off"),[]);
  assert.deepEqual(changed(row("working"),row("idle"),"attention"),[]);
  assert.equal(changed(row("working"),row("idle"),"all").length,1);
});
test("questions, successive approval ids and failed turns are distinct",()=>{
  assert.equal(changed(row("working"),row("question","1"),"attention").length,1);
  assert.equal(changed(row("approval","1"),row("approval","2"),"attention").length,1);
  assert.equal(changed(row("working"),row("failed"),"all").length,1);
});
test("context replies use last task only",()=>{
  const item={id:"test",title:"",body:""};
  assert.equal(suggestions("idle",[{...item,kind:"plan"}],false)[0],"Continue as planned.");
  assert.equal(suggestions("idle",[{...item,kind:"error"},{...item,kind:"user"}],false)[0],"Review the changes.");
  assert.equal(suggestions("idle",[],true)[0],"Fix it and retry.");
  assert.equal(suggestions("working",[],false)[0],"Show progress.");
});
