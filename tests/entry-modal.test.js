'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const entryModal=require('../entry-modal');

function setup(){
  const state={tasks:[],notes:[],transactions:[],sessions:[],habits:[],resources:[],assets:[],investments:[],liabilities:[],budgets:[],routines:[],subjects:[],syllabus:[],goals:[],projects:[]};
  const elements=new Map();
  const $=selector=>{
    if(!elements.has(selector))elements.set(selector,{value:'',textContent:'',innerHTML:'',onclick:null,onchange:null,checked:false,hidden:false,style:{},focus(){}});
    return elements.get(selector);
  };
  let saved=0,rendered=0,closed=0;
  const toasts=[];
  const controller=entryModal.create({
    $,queryAll:()=>[],getState:()=>state,safe:value=>String(value??''),
    dayKey:()=> '2026-11-20',addDays:(n,date=new Date('2026-11-20T12:00:00'))=>{const d=new Date(date);d.setDate(d.getDate()+n);return d},
    dayRe:/^\d{4}-\d{2}-\d{2}$/,toast(msg){toasts.push(msg)},newRecordId:()=>100,
    transactionDate:item=>item.date,subjectOptions:()=>'<option>Polity</option>',habitHistory:()=>[],
    showModal(){},closeModal(){closed++},save(){saved++},render(){rendered++},bindModalClose(){}
  });
  return {state,elements,$,controller,toasts,getCounts:()=>({saved,rendered,closed})};
}

test('creates a task form and saves a new task through the shared modal flow',()=>{
  const {state,$,controller,getCounts}=setup();
  controller.modal('task');
  assert.equal($('#modalTitle').textContent,'New task');
  assert.match($('#modalBody').innerHTML,/id="fTitle"/);
  $('#fTitle').value='Revise polity';
  $('#fDate').value='today';
  $('#fPriority').value='High';
  $('#fCategory').value='Study';
  $('#fEstimate').value='25';
  $('#modalSave').onclick();
  assert.equal(state.tasks.length,1);
  assert.deepEqual(state.tasks[0],{id:100,title:'Revise polity',date:'today',due:'2026-11-20',priority:'High',category:'Study',estimate:25,status:'todo'});
  assert.deepEqual(getCounts(),{saved:1,rendered:1,closed:1});
});

test('edits an existing task without creating a duplicate record',()=>{
  const {state,$,controller}=setup();
  const task={id:7,title:'Old title',date:'today',due:'2026-11-20',priority:'Medium',category:'Study',estimate:0,status:'todo'};
  state.tasks.push(task);
  controller.modal('task',task);
  $('#fTitle').value='Updated title';
  $('#fDate').value='today';
  $('#fPriority').value='Low';
  $('#fCategory').value='Personal';
  $('#fEstimate').value='10';
  $('#modalSave').onclick();
  assert.equal(state.tasks.length,1);
  assert.equal(state.tasks[0].id,7);
  assert.equal(state.tasks[0].title,'Updated title');
  assert.equal(state.tasks[0].priority,'Low');
});

test('saves a manual custom activity without linking it to an exam or syllabus subject',()=>{
  const {state,$,controller}=setup();
  controller.modal('study');
  $('#fSubject').value='Polity';
  $('#fTopic').value='Parliament';
  $('#fCustomTopic').value='Reading Atomic Habits';
  $('#fMinutes').value='60';
  $('#fSessionType').value='Reading';
  $('#examSelect').value='UPSC';
  $('#modalSave').onclick();
  assert.equal(state.sessions.length,1);
  assert.deepEqual(state.sessions[0],{id:100,subject:'',topic:'Reading Atomic Habits',minutes:60,date:'2026-11-20',type:'Reading',exam:''});
});

test('creates and edits a short-term project with milestones through the shared modal flow',()=>{
  const {state,$,controller,getCounts}=setup();
  controller.modal('project');
  assert.equal($('#modalTitle').textContent,'New project');
  $('#fTitle').value='Ship LifeOS Projects';
  $('#fCategory').value='App';
  $('#fProjectStatus').value='Active';
  $('#fDate').value='Jan 2027';
  $('#fBody').value='Short-term parity';
  $('#fMilestones').value='Design UI\nWire modal';
  $('#modalSave').onclick();
  assert.equal(state.projects.length,1);
  assert.equal(state.projects[0].title,'Ship LifeOS Projects');
  assert.equal(state.projects[0].category,'App');
  assert.equal(state.projects[0].tasks,2);
  assert.equal(state.projects[0].done,0);
  assert.equal(state.projects[0].milestones.length,2);
  assert.deepEqual(getCounts(),{saved:1,rendered:1,closed:1});

  state.projects[0].milestones[0].done=true;
  controller.modal('project',state.projects[0]);
  $('#fTitle').value='Ship LifeOS Projects';
  $('#fCategory').value='App';
  $('#fProjectStatus').value='Active';
  $('#fDate').value='Jan 2027';
  $('#fBody').value='Updated scope';
  $('#fMilestones').value='Design UI\nWire modal\nVerify tests';
  $('#modalSave').onclick();
  assert.equal(state.projects.length,1);
  assert.equal(state.projects[0].tasks,3);
  assert.equal(state.projects[0].done,1);
  assert.equal(state.projects[0].milestones[0].done,true);
});

test('connects custom budget and expense categories two-way and preserves canonical casing',()=>{
  const {state,$,controller,toasts,getCounts}=setup();

  // Create a custom budget category
  controller.modal('budget');
  $('#fTitle').value='__custom__';
  $('#fTitle').onchange();
  assert.equal($('#fCustomCategory').hidden,false);
  $('#fCustomCategory').value='  Gym  ';
  $('#fAmount').value='2500';
  $('#modalSave').onclick();
  assert.equal(state.budgets.length,1);
  assert.deepEqual(state.budgets[0],{name:'Gym',total:2500,used:0});

  // Opening the expense modal immediately offers "Gym"
  controller.modal('expense');
  assert.match($('#modalBody').innerHTML,/value="Gym"/);

  // Entering "  gym  " as a custom expense category resolves to canonical "Gym"
  $('#fType').value='expense';
  $('#fTitle').value='Protein shake';
  $('#fAmount').value='450';
  $('#fCategory').value='__custom__';
  $('#fCategory').onchange();
  assert.equal($('#fCustomCategory').hidden,false);
  $('#fCustomCategory').value='  gym  ';
  $('#fTxnDate').value='2026-11-20';
  $('#modalSave').onclick();
  assert.equal(state.transactions.length,1);
  assert.equal(state.transactions[0].category,'Gym');

  // Creating a custom expense category ("Coffee") surfaces it in the budget modal
  controller.modal('expense');
  $('#fType').value='expense';
  $('#fTitle').value='Espresso';
  $('#fAmount').value='180';
  $('#fCategory').value='__custom__';
  $('#fCustomCategory').value='Coffee';
  $('#fTxnDate').value='2026-11-20';
  $('#modalSave').onclick();
  assert.equal(state.transactions.length,2);
  assert.equal(state.transactions[1].category,'Coffee');

  controller.modal('budget');
  assert.match($('#modalBody').innerHTML,/value="Coffee"/);

  // Switching transaction type to income swaps to income categories
  controller.modal('expense');
  $('#fCategory').value='Living';
  $('#fType').value='income';
  $('#fType').onchange();
  assert.match($('#fCategory').innerHTML,/value="Salary"/);
  assert.equal($('#fCategory').value,'Income');
  assert.equal($('#fCustomCategory').hidden,true);

  // Rejects blank custom category name
  const beforeCount=getCounts().saved;
  controller.modal('budget');
  $('#fTitle').value='__custom__';
  $('#fCustomCategory').value='   ';
  $('#fAmount').value='1000';
  $('#modalSave').onclick();
  assert.equal(getCounts().saved,beforeCount);
  assert.ok(toasts.includes('Enter a custom category name.'));
});
