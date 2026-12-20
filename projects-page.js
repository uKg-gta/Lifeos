'use strict';
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LifeOSGoalsPage=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const PROJECT_STATUSES=['Planning','Active','On hold','Completed'];
  function projectIcon(category){
    if(category==='App')return '⌘';
    if(category==='Study')return '▤';
    if(category==='Career')return '◈';
    return '▣';
  }
  function projectProgress(project){
    const milestones=project.milestones||[];
    if(milestones.length){
      const total=milestones.length,done=milestones.filter(item=>item.done).length;
      return {total,done,percent:Math.round(done/total*100)};
    }
    const total=Math.max(0,Number(project.tasks)||0),done=Math.min(total,Math.max(0,Number(project.done)||0));
    return {total,done,percent:total?Math.round(done/total*100):0};
  }
  function create(deps){
    const {$,queryAll,getState,safe,save,render,toast,modal,inPageConfirm,bindModalClose,showModal,closeModal}=deps;
    let segment='goals';
    function setText(selector,value){const el=$(selector);if(el)el.textContent=value}
    function syncHeader(){
      const isGoals=segment==='goals';
      setText('#goalsPageEyebrow',isGoals?'Plan · Long-term direction':'Plan · Short-term execution');
      setText('#goalsPageTitle',isGoals?'Goals':'Projects');
      setText('#goalsPageSubtitle',isGoals?'Set long-term goals, break them into sub-goals and track progress.':'Plan short-term projects, break them into milestones and finish them step by step.');
      const addBtn=$('#goalsAddBtn');
      if(addBtn){
        addBtn.textContent=isGoals?'＋ New goal':'＋ New project';
        if(addBtn.dataset)addBtn.dataset.add=isGoals?'goal':'project';
      }
      setText('#goalTotalLabel',isGoals?'Total goals':'Total projects');
      setText('#goalTotalDesc',isGoals?'Long-term goals':'Short-term projects');
      setText('#goalCountLabel',isGoals?'Active goals':'Active projects');
      setText('#goalCountDesc','Not marked complete');
      setText('#goalsCardTitle',isGoals?'Long-term goals':'Short-term projects');
      queryAll('#goalsSegment [data-segment]').forEach(button=>{
        const active=button.dataset.segment===segment;
        if(button.classList)button.classList.toggle('active',active);
        if(typeof button.setAttribute==='function')button.setAttribute('aria-pressed',active?'true':'false');
        button.onclick=()=>{if(segment===button.dataset.segment)return;segment=button.dataset.segment;projectsPage()};
      });
    }
    function setSegment(next){
      segment=next==='projects'?'projects':'goals';
      projectsPage();
    }
    function getSegment(){return segment}
    function projectsPage(){
      const state=getState();
      syncHeader();
      if(segment==='goals'){
        const goals=state.goals||[];
        const active=goals.filter(goal=>goal.status!=='Completed').length;
        setText('#goalTotal',goals.length);
        setText('#goalCount',active);
        $('#goalGrid').innerHTML=goals.map(goal=>{const subgoals=goal.subgoals||[],done=subgoals.filter(item=>item.done).length,percent=subgoals.length?Math.round(done/subgoals.length*100):0;return '<article class="module goal-card" data-open-goal="'+goal.id+'" tabindex="0"><div class="moduleicon">'+(goal.area==='Studies'?'▤':goal.area==='Health'?'◉':'◇')+'</div><b>'+safe(goal.title)+'</b>'+(subgoals.length?'<div class="bar"><div style="width:'+percent+'%"></div></div><div class="tiny muted">'+done+' of '+subgoals.length+' sub-goals · '+percent+'%</div>':'<div class="tiny muted">No sub-goals added</div>')+'<div class="modulefoot"><span>'+safe(goal.area)+(goal.date?' · '+safe(goal.date):' · No target date')+'</span><span>'+safe(goal.status)+'</span></div></article>'}).join('')||'<div class="empty">Your long-term goals will appear here. Create your first goal when you are ready.</div>';
        queryAll('[data-open-goal]').forEach(element=>{const open=()=>openGoal(Number(element.dataset.openGoal));element.onclick=open;element.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open()}}});
        return;
      }
      const projects=state.projects||[];
      const active=projects.filter(project=>project.status!=='Completed').length;
      setText('#goalTotal',projects.length);
      setText('#goalCount',active);
      $('#goalGrid').innerHTML=projects.map(project=>{
        const {total,done,percent}=projectProgress(project);
        const category=project.category||'Personal';
        return '<article class="module goal-card" data-open-project="'+project.id+'" tabindex="0"><div class="moduleicon">'+projectIcon(category)+'</div><b>'+safe(project.title)+'</b>'+(total?'<div class="bar"><div style="width:'+percent+'%"></div></div><div class="tiny muted">'+done+' of '+total+' milestones · '+percent+'%</div>':'<div class="tiny muted">No milestones added</div>')+'<div class="modulefoot"><span>'+safe(category)+(project.date?' · '+safe(project.date):' · No target date')+'</span><span>'+safe(project.status||'Planning')+'</span></div></article>';
      }).join('')||'<div class="empty">Your short-term projects will appear here. Create your first project when you are ready.</div>';
      queryAll('[data-open-project]').forEach(element=>{const open=()=>openProject(Number(element.dataset.openProject));element.onclick=open;element.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();open()}}});
    }
    function openGoal(id){
      const goal=getState().goals.find(item=>item.id===id);if(!goal)return;const subgoals=goal.subgoals||[],done=subgoals.filter(item=>item.done).length,percent=subgoals.length?Math.round(done/subgoals.length*100):0;
      $('#modalTitle').textContent=goal.title;
      $('#modalBody').innerHTML='<div class="form"><div class="pill">'+safe(goal.area)+' · '+safe(goal.status)+'</div><p>'+safe(goal.desc||'No description added.')+'</p><div class="small muted">Target: '+safe(goal.date||'No target date')+'</div><div class="bar"><div style="width:'+percent+'%"></div></div><b>'+percent+'% progress</b><div class="field"><label>Sub-goals</label>'+(subgoals.length?subgoals.map(item=>'<label class="checkline"><input type="checkbox" data-goal-sub="'+item.id+'" '+(item.done?'checked':'')+'> '+safe(item.text)+'</label>').join(''):'<p class="tiny muted">No sub-goals for this goal.</p>')+'</div><div class="field"><label>Timeline</label>'+((goal.timeline||[]).map(item=>'<div class="rowsub">'+safe(new Date(item.date).toLocaleDateString())+' · '+safe(item.text)+'</div>').join('')||'<div class="rowsub">Goal created</div>')+'</div><div class="field"><label>Goal status</label><select id="goalStatus"><option '+(goal.status==='Not started'?'selected':'')+'>Not started</option><option '+(goal.status==='Active'?'selected':'')+'>Active</option><option '+(goal.status==='Ongoing'?'selected':'')+'>Ongoing</option><option '+(goal.status==='Completed'?'selected':'')+'>Completed</option></select></div><div class="goal-actions"><button class="btn" id="editGoal">Edit goal details</button><button class="btn danger-btn" id="deleteGoal">Delete goal</button></div></div>';
      $('#modalSave').textContent='Done';bindModalClose();showModal();
      $('#modalSave').onclick=()=>{closeModal();save();render()};
      queryAll('[data-goal-sub]').forEach(control=>control.onchange=()=>{const subgoal=goal.subgoals.find(item=>item.id===Number(control.dataset.goalSub));subgoal.done=control.checked;goal.timeline=goal.timeline||[];goal.timeline.unshift({date:new Date().toISOString(),text:(control.checked?'Completed: ':'Reopened: ')+subgoal.text});save();openGoal(id)});
      $('#goalStatus').onchange=event=>{goal.status=event.target.value;goal.timeline=goal.timeline||[];goal.timeline.unshift({date:new Date().toISOString(),text:'Goal marked '+goal.status.toLowerCase()});save();openGoal(id)};
      $('#editGoal').onclick=()=>modal('goal',goal);
      $('#deleteGoal').onclick=()=>inPageConfirm('Delete goal','Delete goal “'+goal.title+'”? Its sub-goals and timeline will also be removed.',()=>{const state=getState(),index=state.goals.findIndex(item=>item.id===goal.id);if(index<0)return;const removed=state.goals.splice(index,1)[0];closeModal();save();render();toast('Goal deleted.',()=>state.goals.splice(Math.min(index,state.goals.length),0,removed))},true);
    }
    function openProject(id){
      const project=(getState().projects||[]).find(item=>item.id===id);if(!project)return;
      const milestones=project.milestones||[],{percent}=projectProgress(project),category=project.category||'Personal';
      $('#modalTitle').textContent=project.title;
      $('#modalBody').innerHTML='<div class="form"><div class="pill">'+safe(category)+' · '+safe(project.status||'Planning')+'</div><p>'+safe(project.desc||'No description added.')+'</p><div class="small muted">Target: '+safe(project.date||'No target date')+'</div><div class="bar"><div style="width:'+percent+'%"></div></div><b>'+percent+'% progress</b><div class="field"><label>Milestones</label>'+(milestones.length?milestones.map(item=>'<label class="checkline"><input type="checkbox" data-project-milestone="'+item.id+'" '+(item.done?'checked':'')+'> '+safe(item.text)+'</label>').join(''):'<p class="tiny muted">No milestones for this project.</p>')+'</div><div class="field"><label>Timeline</label>'+((project.timeline||[]).map(item=>'<div class="rowsub">'+safe(new Date(item.date).toLocaleDateString())+' · '+safe(item.text)+'</div>').join('')||'<div class="rowsub">Project created</div>')+'</div><div class="field"><label>Project status</label><select id="projectStatus">'+PROJECT_STATUSES.map(status=>'<option '+((project.status||'Planning')===status?'selected':'')+'>'+status+'</option>').join('')+'</select></div><div class="goal-actions"><button class="btn" id="editProject">Edit project details</button><button class="btn danger-btn" id="deleteProject">Delete project</button></div></div>';
      $('#modalSave').textContent='Done';bindModalClose();showModal();
      $('#modalSave').onclick=()=>{closeModal();save();render()};
      queryAll('[data-project-milestone]').forEach(control=>control.onchange=()=>{
        const step=(project.milestones||[]).find(item=>item.id===Number(control.dataset.projectMilestone));
        if(!step)return;
        step.done=control.checked;
        project.tasks=project.milestones.length;
        project.done=project.milestones.filter(item=>item.done).length;
        project.timeline=project.timeline||[];
        project.timeline.unshift({date:new Date().toISOString(),text:(control.checked?'Completed: ':'Reopened: ')+step.text});
        save();openProject(id);
      });
      $('#projectStatus').onchange=event=>{
        project.status=event.target.value;
        project.timeline=project.timeline||[];
        project.timeline.unshift({date:new Date().toISOString(),text:'Project marked '+project.status.toLowerCase()});
        save();openProject(id);
      };
      $('#editProject').onclick=()=>modal('project',project);
      $('#deleteProject').onclick=()=>inPageConfirm('Delete project','Delete project “'+project.title+'”? Its milestones and timeline will also be removed.',()=>{const state=getState(),index=state.projects.findIndex(item=>item.id===project.id);if(index<0)return;const removed=state.projects.splice(index,1)[0];closeModal();save();render();toast('Project deleted.',()=>state.projects.splice(Math.min(index,state.projects.length),0,removed))},true);
    }
    return Object.freeze({goalsPage:projectsPage,projectsPage,openGoal,openProject,setSegment,getSegment});
  }
  return Object.freeze({create,projectProgress});
});
