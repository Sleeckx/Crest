import test from 'node:test';
import assert from 'node:assert/strict';
import {Invitations} from '../pwa/invitations.js';

test('installation requests wait for first contact, come back later, and stay off after install',()=>{
  const reminder=new Invitations();
  assert.equal(reminder.due(450,true),'');
  reminder.greet(450);
  assert.equal(reminder.due(451,true),'');
  assert.equal(reminder.due(455,false),'');
  assert.equal(reminder.due(455,true),'install');
  assert.equal(reminder.asked(),1);
  reminder.postpone(456);
  assert.equal(reminder.due(490,true),'');
  assert.equal(reminder.due(491,true),'install');
  assert.equal(reminder.asked(),2);
  reminder.postpone(492,true);
  reminder.greet(512);
  assert.equal(reminder.due(581,true),'');
  assert.equal(reminder.due(582,true),'install');
  assert.equal(reminder.due(2000,false),'');
});
