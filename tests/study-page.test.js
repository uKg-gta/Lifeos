'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const studyPageModule=require('../study-page');

test('creates study page controller with subject and page operations',()=>{
  const controller=studyPageModule.create({$:()=>({}),queryAll:()=>[],getState:()=>({subjects:[],syllabus:[],sessions:[],exams:[]}),getPrefs:()=>({}),safe:String,examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=>''});
  for(const method of ['subjectNames','subjectOptions','refreshSubjectControls','sessionRow','studyPage','wireSessions'])assert.equal(typeof controller[method],'function');
});
test('subject options include a selected value not yet in the saved subject list',()=>{
  const controller=studyPageModule.create({$:()=>({}),queryAll:()=>[],getState:()=>({subjects:['History'],syllabus:[],sessions:[],exams:[]}),getPrefs:()=>({}),safe:String,examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=>''});
  assert.equal(controller.subjectOptions('Polity'),'<option >History</option><option selected>Polity</option>');
});


test('selected exam shows its subjects first and opens only that subject topics',()=>{
  const elements={
    '#examSelect':{value:'CSE'},
    '#examDays':{},'#studyWeek':{},'#sessionCount':{},'#syllabus':{},'#studyRecent':{},
    '#addTopic':{},'#manageSubjects':{},'#editExam':{},'#deleteExam':{},
    '#targetDisplay':{},'#targetSummary':{},'#targetH':{value:''},'#targetM':{value:''},'#saveTarget':{}
  };
  const state={
    exams:[{name:'CSE',date:''}],
    subjects:['Polity','History','Ethics'],
    syllabus:[
      {id:1,exam:'CSE',subject:'Polity',topic:'Constitution',status:'Not started',revisions:0},
      {id:2,exam:'CSE',subject:'History',topic:'Ancient India',status:'Completed',revisions:1},
      {id:3,exam:'Other',subject:'Economy',topic:'GDP',status:'Not started',revisions:0},
      {id:4,exam:'CSE',subject:'Geography',topic:'',status:'Not started',revisions:0}
    ],
    sessions:[]
  };
  let openSubjectButton;
  const controller=studyPageModule.create({
    $:selector=>elements[selector]||(elements[selector]={}),
    queryAll:selector=>selector==='[data-open-subject]'?[openSubjectButton={dataset:{openSubject:'Polity'}}]:[],
    getState:()=>state,getPrefs:()=>({}),safe:value=>String(value),
    examDaysLeft:()=>'',formatMinutes:()=>'',studyWeekMins:()=>0,studyTodayMins:()=>0,
    studyTargetMins:()=>180,studyProgressText:()=>'',formatHoursMinutes:()=>'',save(){},render(){},toast(){},sessionDateLabel:()=>''
  });
  const oldDocument=global.document;
  global.document={activeElement:null};
  try{
    controller.studyPage();
    assert.match(elements['#syllabus'].innerHTML,/Polity/);
    assert.match(elements['#syllabus'].innerHTML,/History/);
    assert.match(elements['#syllabus'].innerHTML,/Geography/);
    assert.match(elements['#syllabus'].innerHTML,/Ethics/);
    assert.doesNotMatch(elements['#syllabus'].innerHTML,/Constitution|Ancient India|GDP/);
    openSubjectButton.onclick();
    assert.match(elements['#syllabus'].innerHTML,/Constitution/);
    assert.doesNotMatch(elements['#syllabus'].innerHTML,/Ancient India|GDP/);
    assert.match(elements['#syllabus'].innerHTML,/data-back-subjects/);
  }finally{
    if(oldDocument===undefined)delete global.document;else global.document=oldDocument;
  }
});
