import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {archive,earlier,later,examples,nextStep} from '../web/examples.mjs';
import {parseReceipt,findings,compareReceipts} from '../web/model.mjs';

const reports = new Map(archive.map(({path,capturedAt})=>{
  const report=parseReceipt(readFileSync(new URL('../web/data/'+path,import.meta.url),'utf8'));
  assert.equal(report.capturedAt,capturedAt);
  return [path,report];
}));
test('guided examples use real locations from retained reports',()=>{
  for(const [key,count] of [['contrast',34],['buttons',34],['review',1]]){
    const {page,view,rule}=examples[key];
    const rows=findings(reports.get(earlier),view).filter(r=>r.page===page && r.rule===rule);
    assert.equal(rows.length,count);
    assert.ok(nextStep(rows[0]));
  }
});
test('the later comparison covers Stream Atlas and no longer observes both sets',()=>{
  const result=compareReceipts(reports.get(later),reports.get(earlier));
  assert.equal(result.resolved.length,68);
  assert.ok(result.resolved.every(r=>r.page===examples.changes.page));
  assert.equal(result.introduced.length,0);
  assert.equal(result.review.length,0);
});
