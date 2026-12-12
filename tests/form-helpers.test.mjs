import test from 'node:test';
import assert from 'node:assert/strict';
import {groupAmount,formatAmountInput,passwordRules} from '../dist/client/shahrak/assets/form-helpers.js';

test('amount entry groups pasted Persian/Arabic digits without numeric precision loss',()=>{
  assert.equal(groupAmount('۵۰۰۰۰۰۰۰'),'50,000,000');
  assert.equal(groupAmount('٥٠٬٠٠٠٬٠٠٠'),'50,000,000');
  assert.equal(groupAmount('9007199254740993123'),'9,007,199,254,740,993,123');
  assert.equal(groupAmount(''),'');
  for(const invalid of ['-5000','1.5','1e6','50x000'])assert.equal(groupAmount(invalid),invalid);
});
test('amount editing keeps the caret at the same digit when inserting separators',()=>{
  const field={value:'50000000',selectionStart:3,setSelectionRange(a,b){this.selection=[a,b];}};
  formatAmountInput(field);assert.equal(field.value,'50,000,000');assert.deepEqual(field.selection,[4,4]);
});
test('live password feedback matches the API minimum rules and is not a strength score',()=>{
  assert.deepEqual(passwordRules('abc'),{length:false,letter:true,number:false});
  assert.deepEqual(passwordRules('1234567890'),{length:true,letter:false,number:true});
  assert.deepEqual(passwordRules('abcdefghij'),{length:true,letter:true,number:false});
  assert.deepEqual(passwordRules('abcdefgh1!'),{length:true,letter:true,number:true});
  assert.equal(passwordRules('abcdefgh۱!').number,false);
});
