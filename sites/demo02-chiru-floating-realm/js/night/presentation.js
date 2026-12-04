import './app.js';
// Visibility only suspends rendering; it must never restart or reset a user's run.
addEventListener('message',e=>{if(e.source!==parent)return;
 if(e.data?.type==='journey-visibility')window.presentationInactive=!e.data.visible;
 if(e.data?.type==='journey-command')scenePreview.command(e.data.key);
 if(e.data?.type==='journey-first-entry')scenePreview.command('h');
 if(e.data?.type==='journey-music')scenePreview.setMusic(e.data.visual);
});
addEventListener('pointerdown',()=>parent.postMessage({type:'journey-gesture'},'*'),{passive:true});
addEventListener('keydown',()=>parent.postMessage({type:'journey-gesture'},'*'));
parent.postMessage({type:'journey-night-ready'},'*');
