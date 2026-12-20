'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const projectsModule=require('../projects-page');

function createHarness(initialState={goals:[],projects:[]}){
  const elements=new Map();
  const segmentButtons=[
    {dataset:{segment:'goals'},classList:{toggle(){}},setAttribute(){},onclick:null},
    {dataset:{segment:'projects'},classList:{toggle(){}},setAttribute(){},onclick:null},
  ];
  const $=selector=>{
    if(!elements.has(selector))elements.set(selector,{textContent:'',innerHTML:'',dataset:{},onclick:null,onchange:null});
    return elements.get(selector);
  };
  const queryAll=selector=>{
    if(selector==='#goalsSegment [data-segment]')return segmentButtons;
    return [];
  };
  let saved=0,rendered=0,opened=0;
  const controller=projectsModule.create({
    $,queryAll,getState:()=>initialState,safe:value=>String(value??''),
    save(){saved++},render(){rendered++},toast(){},modal(){},inPageConfirm(){},
    bindModalClose(){},showModal(){opened++},closeModal(){},
  });
  return {controller,$,segmentButtons,getCounts:()=>({saved,rendered,opened})};
}

test('creates goals and projects page controller with expected API',()=>{
  const {controller}=createHarness();
  for(const method of ['goalsPage','projectsPage','openGoal','openProject','setSegment','getSegment']){
    assert.equal(typeof controller[method],'function');
  }
});

test('renders long-term goals by default and switches to short-term projects',()=>{
  const state={
    goals:[{id:1,title:'Crack UPSC',area:'Studies',date:'2028',status:'Active',subgoals:[{id:10,text:'Polity',done:true},{id:11,text:'Economy',done:false}]}],
    projects:[{id:2,title:'Ship LifeOS v1.1',category:'App',date:'Jan 2027',status:'Active',tasks:2,done:1,milestones:[{id:20,text:'Design',done:true},{id:21,text:'Release',done:false}]}],
  };
  const {controller,$}=createHarness(state);
  controller.goalsPage();
  assert.equal(controller.getSegment(),'goals');
  assert.equal($('#goalsPageTitle').textContent,'Goals');
  assert.equal($('#goalsAddBtn').dataset.add,'goal');
  assert.equal($('#goalTotal').textContent,1);
  assert.match($('#goalGrid').innerHTML,/Crack UPSC/);
  assert.match($('#goalGrid').innerHTML,/1 of 2 sub-goals · 50%/);

  controller.setSegment('projects');
  assert.equal(controller.getSegment(),'projects');
  assert.equal($('#goalsPageTitle').textContent,'Projects');
  assert.equal($('#goalsAddBtn').dataset.add,'project');
  assert.equal($('#goalTotalLabel').textContent,'Total projects');
  assert.match($('#goalGrid').innerHTML,/Ship LifeOS v1\.1/);
  assert.match($('#goalGrid').innerHTML,/1 of 2 milestones · 50%/);
});

test('computes project progress from milestones and falls back to legacy counters',()=>{
  assert.deepEqual(
    projectsModule.projectProgress({id:1,title:'A',status:'Active',tasks:0,done:0,milestones:[{id:1,text:'M1',done:true},{id:2,text:'M2',done:true},{id:3,text:'M3',done:false}]}),
    {total:3,done:2,percent:67}
  );
  assert.deepEqual(
    projectsModule.projectProgress({id:2,title:'Legacy',status:'Active',tasks:4,done:2,milestones:[]}),
    {total:4,done:2,percent:50}
  );
});

test('opens project detail modal with milestones and status controls',()=>{
  const state={
    goals:[],
    projects:[{id:5,title:'Portfolio refresh',category:'Career',date:'Next month',status:'Planning',desc:'Update essays',tasks:1,done:0,milestones:[{id:50,text:'Audit links',done:false}],timeline:[]}],
  };
  const {controller,$,getCounts}=createHarness(state);
  controller.openProject(5);
  assert.equal($('#modalTitle').textContent,'Portfolio refresh');
  assert.match($('#modalBody').innerHTML,/Audit links/);
  assert.match($('#modalBody').innerHTML,/id="projectStatus"/);
  assert.equal(getCounts().opened,1);
});
