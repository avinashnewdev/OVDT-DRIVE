const sample=[
{name:'Personal',type:'Folder',size:'—',modified:'Today',kind:'folder',icon:'📁'},
{name:'Videos',type:'Folder',size:'—',modified:'Today',kind:'folder',icon:'📁'},
{name:'Music',type:'Folder',size:'—',modified:'Yesterday',kind:'folder',icon:'📁'},
{name:'Project overview.pdf',type:'PDF document',size:'2.4 MB',modified:'Yesterday',kind:'document',icon:'▤'},
{name:'Travel memories.mp4',type:'Video',size:'1.2 GB',modified:'12 Nov 2026',kind:'media',icon:'▶'},
{name:'Evening playlist.mp3',type:'Audio',size:'8.6 MB',modified:'10 Nov 2026',kind:'media',icon:'♫'}];
let files=window.ovdtDrive?[]:[...sample],filter='all',ascending=true,activeChatTitle='';
const rows=document.getElementById('fileRows'),toast=document.getElementById('toast');
function say(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(window.toastTimer);window.toastTimer=setTimeout(()=>toast.classList.remove('show'),2600)}
function render(){
  let q=document.getElementById('search').value.toLowerCase();
  let data=files.filter(f=>(f.name.toLowerCase().includes(q))&&(filter==='all'||(filter==='folders'?f.kind==='folder':filter==='media'?f.kind==='media':f.kind==='document')));
  data.sort((a,b)=>ascending?a.name.localeCompare(b.name):b.name.localeCompare(a.name));
  rows.innerHTML=data.length?data.map(f=>'<tr><td><div class="filecell"><div class="fileicon '+(f.kind==='folder'?'folder':f.kind==='media'?'video':'')+'">'+f.icon+'</div>'+esc(f.name)+'</div></td><td>'+esc(String(f.type??''))+'</td><td>'+esc(String(f.size??''))+'</td><td>'+esc(String(f.modified??''))+'</td><td>'+(window.ovdtDrive&&f.id?'<button class="row-action download" data-download-id="'+esc(f.id)+'">Download</button>'+'<button class="row-action" data-pin-id="'+esc(f.id)+'">Pin offline</button>'+(f.canDelete?'<button class="row-action" data-delete-id="'+esc(f.id)+'">Delete</button>':''):'—')+'</td></tr>').join(''):'<tr><td colspan="5"><div class="empty">'+(window.ovdtDrive?(activeChatTitle?'No files found in this Telegram chat.':'Connect Telegram and choose a storage chat to see your real cloud files.'):'No matching items found.')+'</div></td></tr>';
  rows.querySelectorAll('[data-download-id]').forEach(button=>button.addEventListener('click',async()=>{
    button.disabled=true;
    try{
      const result=await window.ovdtDrive.downloadTelegramFile(button.dataset.downloadId);
      if(!result.cancelled)say('Saved '+result.fileName+' to your selected location.');
      document.querySelector('#page-drive .subtitle').textContent='All your files, in one simple space.';
    }catch(error){document.querySelector('#page-drive .subtitle').textContent='All your files, in one simple space.';say(error.message||'Could not download this Telegram file.');}
    finally{button.disabled=false;}
  }));
  rows.querySelectorAll('[data-pin-id]').forEach(button=>button.addEventListener('click',async()=>{
    button.disabled=true;button.textContent='Pinning…';
    try{
      const result=await window.ovdtDrive.pinTelegramFileOffline(button.dataset.pinId);
      renderOfflinePins(result.pins);
      say(result.alreadyPinned?'This file is already pinned offline.':'Saved an offline copy on this PC.');
    }catch(error){say(error.message||'Could not pin this file offline.');}
    finally{button.disabled=false;button.textContent='Pin offline';}
  }));
  rows.querySelectorAll('[data-delete-id]').forEach(button=>button.addEventListener('click',async()=>{
    if(!window.confirm('Delete this file from the selected Telegram chat for everyone? This cannot be undone.'))return;
    button.disabled=true;
    try{
      const result=await window.ovdtDrive.deleteTelegramFile(button.dataset.deleteId);
      files=mapTelegramEntries(result.entries);render();updateStorageStats(result.entries);
      say('File deleted from Telegram.');
    }catch(error){button.disabled=false;say(error.message||'Could not delete this Telegram file.');}
  }));
  document.getElementById('fileCount').textContent=files.length;
}
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
document.querySelectorAll('.nav button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.nav button').forEach(x=>x.classList.remove('active'));b.classList.add('active');showPage(b.dataset.page,b.textContent.trim())}));
function showPage(id,label){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));let p=document.getElementById('page-'+id);if(p)p.classList.add('active');document.getElementById('crumbName').textContent=label}
document.getElementById('search').addEventListener('input',render);
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tabs button').forEach(x=>x.classList.remove('active'));b.classList.add('active');filter=b.dataset.filter;render()}));
document.getElementById('sortBtn').onclick=()=>{ascending=!ascending;document.getElementById('sortBtn').textContent=ascending?'Name ↑':'Name ↓';render()};
document.getElementById('clearSearch').onclick=()=>{document.getElementById('search').value='';render()};
document.getElementById('uploadBtn').onclick=async()=>{
  if(!window.ovdtDrive){document.getElementById('fileInput').click();return;}
  try{
    const status=await window.ovdtDrive.getTelegramStatus();
    if(!status.connected){say('Connect Telegram and choose a storage chat before uploading.');return;}
    const result=await window.ovdtDrive.uploadFiles();
    if(result.cancelled)return;
    files=mapTelegramEntries(result.entries);render();updateStorageStats(result.entries);
    document.querySelector('#page-drive .subtitle').textContent='Telegram · '+activeChatTitle+' · '+files.length+' files';
    say('Upload complete. '+files.length+' files are now listed.');
  }catch(error){say(error.message||'Telegram upload failed.');}
};
document.getElementById('fileInput').onchange=e=>{[...e.target.files].forEach(f=>files.push({name:f.name,type:f.type||'File',size:f.size>1048576?(f.size/1048576).toFixed(1)+' MB':(f.size/1024).toFixed(0)+' KB',modified:'Just now',kind:f.type.startsWith('video/')||f.type.startsWith('audio/')?'media':'document',icon:f.type.startsWith('video/')?'▶':f.type.startsWith('audio/')?'♫':'▤'}));render();say('Added to this browser preview only — not uploaded to Telegram.');e.target.value=''};
document.getElementById('newFolder').onclick=()=>{if(window.ovdtDrive){say('Telegram virtual folders are not implemented yet.');return;}let n=prompt('Enter a folder name');if(n&&n.trim()){files.push({name:n.trim(),type:'Folder',size:'—',modified:'Just now',kind:'folder',icon:'📁'});render();say('Sample folder created in this preview.')}};

// Telegram desktop sign-in. In the GitHub Pages browser preview this stays disabled.
const telegramModal=document.getElementById('telegramModal');
const telegramForm=document.getElementById('telegramForm');
const telegramCredentials=document.getElementById('telegramCredentials');
const telegramAuthPrompt=document.getElementById('telegramAuthPrompt');
const telegramPromptValue=document.getElementById('telegramPromptValue');
const telegramSubmit=document.getElementById('telegramSubmit');
const telegramQrPanel=document.getElementById('telegramQrPanel');
const telegramQrImage=document.getElementById('telegramQrImage');
const telegramQrStatus=document.getElementById('telegramQrStatus');
let activeAuthPrompt=null;
let telegramLoginMethod='qr';
function setTelegramLoginMethod(){
  telegramLoginMethod='qr';
  document.getElementById('telegramQrMode').classList.add('primary');
  document.getElementById('telegramQrMode').setAttribute('aria-pressed','true');
  telegramQrPanel.hidden=false;
  telegramSubmit.textContent='Generate QR code';
}
function clearTelegramQr(message='QR code will appear here after you start sign-in.'){
  telegramQrImage.removeAttribute('src');
  telegramQrImage.hidden=true;
  document.getElementById('telegramQrPlaceholder').hidden=false;
  telegramQrStatus.textContent=message;
}
function closeTelegramModal(cancelPrompt=false){
  if(cancelPrompt&&window.ovdtDrive){
    if(activeAuthPrompt)window.ovdtDrive.respondToAuthPrompt({requestId:activeAuthPrompt.requestId,cancelled:true});
    window.ovdtDrive.cancelTelegramLogin().catch(()=>{});
  }
  activeAuthPrompt=null;telegramModal.hidden=true;telegramPromptValue.value='';
  clearTelegramQr();
}
function showTelegramCredentials(configured=true){
  telegramCredentials.hidden=false;telegramAuthPrompt.hidden=true;
  document.getElementById('telegramModalTitle').textContent='Connect Telegram';
  document.getElementById('telegramModalDescription').textContent='Sign in securely by scanning a QR code with the Telegram app.';
  setTelegramLoginMethod();
  telegramSubmit.disabled=!configured;
  clearTelegramQr(configured
    ? 'Open Telegram → Settings → Devices → Link Desktop Device, then scan this QR code.'
    : 'Telegram sign-in is not enabled in this build yet. The app publisher must configure Telegram once; you do not need to enter API credentials.');
  telegramModal.hidden=false;
}
function setTelegramConnected(){
  document.getElementById('connectBtn').textContent='Choose storage chat';
  document.querySelector('.profile small').textContent='Telegram connected';
  document.querySelector('.status').innerHTML='<i class="dot"></i> Connected';
  document.getElementById('disconnectBtn').hidden=false;
  document.getElementById('telegramAccountStatus').textContent='Connected · session encrypted on this PC';
  document.getElementById('telegramAccountTag').textContent='Online';
}
function setTelegramDisconnected(){
  document.getElementById('connectBtn').textContent='Connect Telegram';
  document.querySelector('.profile small').textContent='Not connected';
  document.querySelector('.status').innerHTML='<i class="dot"></i> '+(window.ovdtDrive?'Not connected':'Demo mode');
  document.getElementById('disconnectBtn').hidden=true;
  document.getElementById('telegramAccountStatus').textContent='Not connected · desktop sign-in required';
  document.getElementById('telegramAccountTag').textContent='Offline';
  files=window.ovdtDrive?[]:[...sample];filter='all';activeChatTitle='';document.getElementById('search').value='';render();
  document.querySelector('#page-drive .subtitle').textContent='All your files, in one simple space.';
  document.querySelector('.quick-panel').style.display=window.ovdtDrive?'none':'';
  document.querySelector('.content-grid').style.gridTemplateColumns='';
  document.querySelector('.storage .big').textContent='Connect to see storage';
  const storageTexts=document.querySelectorAll('.storage .muted');
  storageTexts[0].textContent='Your Telegram storage usage will appear here after setup.';
  storageTexts[1].textContent='No account connected';
  document.querySelector('.storage .bar').hidden=false;
}
async function openTelegramChatPicker(){
  const modal=document.getElementById('telegramChatModal');
  const select=document.getElementById('telegramChatSelect');
  const note=document.getElementById('telegramChatNote');
  modal.hidden=false;select.innerHTML='<option value="">Loading chats...</option>';note.textContent='Fetching your Telegram chat list...';
  try{
    const dialogs=await window.ovdtDrive.listTelegramDialogs();
    select.innerHTML='';
    if(!dialogs.length){select.innerHTML='<option value="">No available chats found</option>';note.textContent='Join a Telegram chat or channel containing files, then refresh.';return;}
    for(const dialog of dialogs){const option=document.createElement('option');option.value=dialog.id;option.textContent=dialog.title;select.appendChild(option);}
    note.textContent=dialogs.length+' chats available. Select the chat where your files are stored.';
  }catch(error){select.innerHTML='<option value="">Could not load chats</option>';note.textContent=error.message||'Could not load Telegram chats.';}
}
function updateStorageStats(entries){
  const totalBytes=entries.reduce((sum,entry)=>sum+Number(entry.size||0),0);
  document.querySelector('.storage .big').textContent=formatBytes(totalBytes);
  const storageTexts=document.querySelectorAll('.storage .muted');
  storageTexts[0].textContent='Total size of indexed files in this selected Telegram chat.';
  storageTexts[1].textContent='Telegram quota is not reported here.';
  document.querySelector('.storage .bar').hidden=true;
}
function mapTelegramEntries(remote){
  return remote.map(entry=>{
    const mime=String(entry.mimeType||'application/octet-stream');
    const media=mime.startsWith('video/')||mime.startsWith('audio/');
    return {id:entry.id,canDelete:entry.canDelete===true,name:entry.name,type:mime,size:formatBytes(entry.size),modified:entry.modifiedAt?new Date(entry.modifiedAt).toLocaleDateString():'—',kind:media?'media':'document',icon:mime.startsWith('video/')?'▶':mime.startsWith('audio/')?'♫':'▤'};
  });
}
async function selectTelegramStorageChat(){
  const select=document.getElementById('telegramChatSelect');
  const key=select.value;if(!key){say('Select a Telegram chat first.');return;}
  activeChatTitle=select.options[select.selectedIndex]?.textContent||'Telegram chat';
  const choose=document.getElementById('telegramChatChoose');choose.disabled=true;choose.textContent='Loading files...';
  try{
    const remote=await window.ovdtDrive.selectTelegramChat(key);
    files=mapTelegramEntries(remote);
    filter='all';document.querySelectorAll('.tabs button').forEach(b=>b.classList.toggle('active',b.dataset.filter==='all'));
    document.getElementById('search').value='';render();document.getElementById('telegramChatModal').hidden=true;
    document.getElementById('crumbName').textContent='My Drive';
    document.querySelector('#page-drive .subtitle').textContent='Telegram · '+activeChatTitle+' · '+files.length+' files';
    document.querySelector('.quick-panel').style.display='none';
    document.querySelector('.content-grid').style.gridTemplateColumns='1fr';
    updateStorageStats(remote);
    say('Loaded '+files.length+' files from Telegram.');
  }catch(error){say(error.message||'Could not load Telegram files.');}
  finally{choose.disabled=false;choose.textContent='Use this chat';}
}
function formatBytes(value){if(!Number.isFinite(Number(value))||Number(value)<0)return'—';const bytes=Number(value);if(bytes===0)return'0 B';const units=['B','KB','MB','GB','TB'];const index=Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),units.length-1);return(bytes/Math.pow(1024,index)).toFixed(index===0?0:1)+' '+units[index];}
document.getElementById('connectBtn').onclick=async()=>{
  if(!window.ovdtDrive){say('This is the browser preview. Install the Windows desktop build to connect Telegram.');return;}
  try{
    const status=await window.ovdtDrive.getTelegramStatus();
    if(status.connected){await openTelegramChatPicker();return;}
    if(status.saved){say('Reconnecting to Telegram...');await window.ovdtDrive.resumeTelegram();setTelegramConnected();await openTelegramChatPicker();}
    else showTelegramCredentials(status.configured===true);
  }catch(error){say(error.message||'Could not connect to Telegram.');}
};

window.ovdtDrive?.onDriveStatus?.(status=>{
  const button=document.getElementById('mountBtn');
  if(status.mounted){
    button.textContent='Unmount '+status.mountPoint.slice(0,2);
    button.dataset.mounted='true';
    say('OVDT-DRIVE mounted at '+status.mountPoint);
  }else{
    button.textContent='Mount Drive';button.dataset.mounted='false';
    if(status.exitCode!==undefined&&status.exitCode!==0)say('Drive engine stopped. Check that Dokany is installed.');
  }
});
window.ovdtDrive?.onDriveError?.(error=>say(error.message||'Drive mount error.'));
document.getElementById('mountBtn').onclick=async()=>{
  if(!window.ovdtDrive){say('Drive mounting is available in the Windows desktop app only.');return;}
  try{
    const status=await window.ovdtDrive.getDriveStatus();
    if(status.mounted){await window.ovdtDrive.unmountDrive();say('Unmounting '+status.mountPoint+'...');return;}
    const settings=await window.ovdtDrive.getAppSettings();
    const result=await window.ovdtDrive.mountDrive(settings.driveLetter);
    say('Starting '+settings.driveName+' at '+result.mountPoint+'...');
  }catch(error){say(error.message||'Could not mount drive. Check the drive letter and Dokany installation.');}
};

window.ovdtDrive?.onUploadProgress?.(progress=>{
  const percent=Math.min(100,Math.max(0,Math.floor(Number(progress.progress||0)*100)));
  document.querySelector('#page-drive .subtitle').textContent='Uploading '+progress.fileName+' · '+percent+'% ('+progress.fileIndex+'/'+progress.totalFiles+')';
});
window.ovdtDrive?.onDownloadProgress?.(progress=>{
  const percent=Math.min(100,Math.max(0,Math.floor(Number(progress.progress||0)*100)));
  document.querySelector('#page-drive .subtitle').textContent='Downloading '+progress.fileName+' · '+percent+'%';
});
window.ovdtDrive?.onTelegramQr?.(payload=>{
  if(!payload){
    clearTelegramQr('QR sign-in ended. Generate a new code to try again.');
    return;
  }
  telegramQrImage.src=payload.dataUrl;
  telegramQrImage.hidden=false;
  document.getElementById('telegramQrPlaceholder').hidden=true;
  const expiry=Number(payload.expiresAt);
  telegramQrStatus.textContent=Number.isFinite(expiry)
    ? 'Scan this code in Telegram → Settings → Devices. This code expires at '+new Date(expiry).toLocaleTimeString()+'. A new code appears automatically if needed.'
    : 'Scan this code in Telegram → Settings → Devices → Link Desktop Device.';
});
document.getElementById('telegramQrMode').onclick=()=>setTelegramLoginMethod();

window.ovdtDrive?.onAuthPrompt?.(payload=>{
  activeAuthPrompt=payload;
  telegramCredentials.hidden=true;telegramQrPanel.hidden=true;telegramAuthPrompt.hidden=false;
  const labels={code:'Enter the Telegram login code',password:'Enter your Telegram 2-step verification password',email:'Enter your login email address', 'email-code':'Enter the email verification code'};
  document.getElementById('telegramModalTitle').textContent='Telegram verification';
  document.getElementById('telegramModalDescription').textContent='This value is sent to Telegram through the desktop app. It is not saved in the GitHub Pages preview.';
  const label=document.getElementById('telegramPromptLabel');
  label.firstChild.textContent=(labels[payload.promptType]||'Enter verification value')+' ';
  telegramPromptValue.type=payload.promptType==='password'?'password':'text';
  telegramPromptValue.autocomplete=payload.promptType==='code'||payload.promptType==='email-code'?'one-time-code':'off';
  telegramPromptValue.value='';telegramSubmit.textContent='Verify';telegramModal.hidden=false;telegramPromptValue.focus();
});
telegramForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(activeAuthPrompt){
    const response=telegramPromptValue.value;
    if(!response){say('Enter the requested verification value.');return;}
    window.ovdtDrive.respondToAuthPrompt({requestId:activeAuthPrompt.requestId,value:response});
    activeAuthPrompt=null;telegramModal.hidden=true;telegramPromptValue.value='';return;
  }
  if(!window.ovdtDrive){say('Open the Windows desktop app to connect Telegram.');return;}
  telegramSubmit.disabled=true;telegramSubmit.textContent='Connecting...';
  try{
    telegramQrStatus.textContent=telegramLoginMethod==='qr'?'Waiting for Telegram to approve this QR code...':'Sending a sign-in code to Telegram...';
    await window.ovdtDrive.connectTelegram({method:'qr'});
    closeTelegramModal();setTelegramConnected();say('Telegram connected successfully.');await openTelegramChatPicker();
  }catch(error){
    if(!/cancelled/i.test(error.message||''))say(error.message||'Telegram sign-in failed.');
    clearTelegramQr(error.message||'Could not sign in. Try again.');
  }
  finally{telegramSubmit.disabled=false;telegramSubmit.textContent='Generate QR code';}
});
document.getElementById('telegramCancel').onclick=()=>closeTelegramModal(true);
document.getElementById('telegramModalClose').onclick=()=>closeTelegramModal(true);
document.getElementById('telegramChatClose').onclick=()=>document.getElementById('telegramChatModal').hidden=true;
document.getElementById('telegramChatCancel').onclick=()=>document.getElementById('telegramChatModal').hidden=true;
document.getElementById('telegramChatChoose').onclick=selectTelegramStorageChat;

document.getElementById('disconnectBtn').onclick=async()=>{
  if(!window.ovdtDrive){say('Disconnect is available in the Windows desktop app.');return;}
  const confirmed=window.confirm('This removes the encrypted Telegram session from this PC. It does not revoke the Telegram session from your Telegram account. Continue?');
  if(!confirmed)return;
  try{
    await window.ovdtDrive.disconnectTelegram();
    files=[];render();setTelegramDisconnected();say('Local Telegram session cleared.');
  }catch(error){say(error.message||'Could not disconnect Telegram.');}
};


document.getElementById('helpBtn').onclick=()=>say(window.ovdtDrive?'OVDT-DRIVE Windows desktop app · Telegram cloud connection.':'OVDT-DRIVE browser design preview · Telegram connection is available only in the Windows app.');
document.querySelectorAll('.toggle').forEach(b=>b.onclick=()=>b.classList.toggle('on'));

function installDriveSettings(){
  const page=document.getElementById('page-settings');
  if(!page||document.getElementById('driveSyncSettings'))return;
  const style=document.createElement('style');
  style.textContent='.drive-settings-grid{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}.drive-settings-grid .section-card{min-width:0}.drive-settings-control{width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 11px;background:#fff;color:var(--ink);font:600 11px inherit}.drive-settings-actions{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:12px}.drive-settings-status{font-size:10px;color:var(--muted);line-height:1.6;margin-top:10px}@media(max-width:700px){.drive-settings-grid{grid-template-columns:1fr}}';
  document.head.appendChild(style);
  const grid=document.createElement('div');grid.className='drive-settings-grid';grid.id='driveSyncSettings';
  grid.innerHTML='<section class="section-card"><div class="section-head"><h2>Automatic cloud sync</h2><span class="tag" id="syncStateTag">Off</span></div><label class="setting-row"><span><b>Enable auto sync</b><small>Refresh this Telegram file collection in the background while the app is open.</small></span><input id="autoSyncEnabled" type="checkbox"></label><div class="setting-row"><span><b>Sync interval</b><small>Choose how often OVDT checks for new files.</small></span><select class="drive-settings-control" id="syncInterval" style="max-width:112px"><option value="1">1 min</option><option value="5">5 min</option><option value="15">15 min</option><option value="30">30 min</option><option value="60">60 min</option></select></div><div class="drive-settings-actions"><button class="btn primary" id="syncNowBtn" type="button">Sync now</button></div><div class="drive-settings-status" id="syncStatusText">Connect Telegram and select a storage chat to start syncing.</div></section><section class="section-card"><div class="section-head"><h2>Virtual drive</h2><span class="tag">Windows</span></div><label class="setting-row"><span><b>Drive letter</b><small>Choose an unused letter from D: to Z:.</small></span><select class="drive-settings-control" id="driveLetter" style="max-width:90px"></select></label><label class="setting-row"><span><b>Drive name</b><small>Name shown in File Explorer.</small></span><input class="drive-settings-control" id="driveName" maxlength="32" value="OVDT Cloud" style="max-width:180px"></label><div class="drive-settings-actions"><button class="btn primary" id="saveDriveSettings" type="button">Save settings</button><span class="drive-settings-status" id="driveSettingsStatus">Unmount the drive before changing its letter or name.</span></div></section>';
  page.appendChild(grid);
  const letters=document.getElementById('driveLetter');
  for(let code=68;code<=90;code++){const letter=String.fromCharCode(code),option=document.createElement('option');option.value=letter;option.textContent=letter+':';letters.appendChild(option);}
  document.getElementById('autoSyncEnabled').addEventListener('change',saveDriveSettings);
  document.getElementById('syncInterval').addEventListener('change',saveDriveSettings);
  document.getElementById('saveDriveSettings').addEventListener('click',saveDriveSettings);
  document.getElementById('syncNowBtn').addEventListener('click',async()=>{
    const button=document.getElementById('syncNowBtn');button.disabled=true;
    try{const result=await window.ovdtDrive.refreshTelegramFiles();if(result.entries){files=mapTelegramEntries(result.entries);render();updateStorageStats(result.entries);}setSyncStatus({state:'success',lastSyncAt:result.lastSyncAt});say('Cloud sync completed.');}
    catch(error){say(error.message||'Sync failed.');}
    finally{button.disabled=false;}
  });
}
async function saveDriveSettings(){
  if(!window.ovdtDrive){say('Settings can be saved in the Windows desktop app.');return;}
  const button=document.getElementById('saveDriveSettings');button.disabled=true;
  try{
    const result=await window.ovdtDrive.saveAppSettings({autoSync:document.getElementById('autoSyncEnabled').checked,syncIntervalMinutes:Number(document.getElementById('syncInterval').value),driveLetter:document.getElementById('driveLetter').value,driveName:document.getElementById('driveName').value});
    document.getElementById('driveSettingsStatus').textContent='Saved. New drive name and letter apply on the next mount.';
    document.getElementById('syncStateTag').textContent=result.autoSync?'Auto sync on':'Off';
    document.getElementById('syncStatusText').textContent=result.autoSync?'Auto sync runs every '+result.syncIntervalMinutes+' minute(s) while the app is open and a Telegram collection is selected.':'Automatic sync is paused.';
    say('Drive and sync settings saved.');
  }catch(error){document.getElementById('driveSettingsStatus').textContent=error.message||'Could not save settings.';say(error.message||'Could not save settings.');}
  finally{button.disabled=false;}
}
function setSyncStatus(status){
  if(!status)return;
  const tag=document.getElementById('syncStateTag'),textNode=document.getElementById('syncStatusText');
  if(!tag||!textNode)return;
  if(status.state==='syncing'){tag.textContent='Syncing…';textNode.textContent='Checking Telegram for new files…';return;}
  if(status.state==='error'){tag.textContent='Sync error';textNode.textContent=status.message||'Sync failed. The next scheduled attempt will retry.';return;}
  if(status.state==='success'){
    tag.textContent='Up to date';
    textNode.textContent='Last sync: '+new Date(status.lastSyncAt||Date.now()).toLocaleString()+(status.reason==='scheduled'?' · automatic':' · manual');
    if(status.entries){files=mapTelegramEntries(status.entries);render();updateStorageStats(status.entries);}
  }
}
window.ovdtDrive?.onSyncStatus?.(setSyncStatus);
if(window.ovdtDrive){
  installDriveSettings();
  window.ovdtDrive.getAppSettings().then(settings=>{
    document.getElementById('autoSyncEnabled').checked=settings.autoSync;
    document.getElementById('syncInterval').value=String(settings.syncIntervalMinutes);
    document.getElementById('driveLetter').value=settings.driveLetter;
    document.getElementById('driveName').value=settings.driveName;
    document.getElementById('syncStateTag').textContent=settings.autoSync?'Auto sync on':'Off';
    document.getElementById('syncStatusText').textContent=settings.autoSync?'Auto sync runs every '+settings.syncIntervalMinutes+' minute(s) while the app is open and a Telegram collection is selected.':'Automatic sync is paused.';
  }).catch(error=>say(error.message||'Could not load settings.'));
}

function renderOfflinePins(items){
  const host=document.getElementById('offlinePinsList');if(!host)return;
  if(!Array.isArray(items)||!items.length){host.className='empty';host.textContent='No offline files pinned yet.';return;}
  host.className='';
  host.innerHTML=items.map(item=>'<div class="activity-row"><div class="bubble">↓</div><div style="min-width:0;flex:1"><p>'+esc(String(item.name||'File'))+'</p><small>'+esc(formatBytes(item.size||0))+' · Pinned '+esc(new Date(item.pinnedAt).toLocaleString())+'</small></div><button class="row-action" data-unpin="'+esc(item.fileName)+'">Remove</button></div>').join('');
  host.querySelectorAll('[data-unpin]').forEach(button=>button.addEventListener('click',async()=>{
    if(!window.confirm('Remove this offline copy from this PC? The original Telegram file will not be deleted.'))return;
    button.disabled=true;
    try{renderOfflinePins(await window.ovdtDrive.removeOfflinePin(button.dataset.unpin));say('Offline copy removed from this PC.');}
    catch(error){say(error.message||'Could not remove offline copy.');button.disabled=false;}
  }));
}
if(window.ovdtDrive)window.ovdtDrive.getOfflinePins().then(renderOfflinePins).catch(()=>{});
function renderTransferHistory(items){
  const host=document.getElementById('transferHistoryList');
  if(!host)return;
  if(!Array.isArray(items)||!items.length){host.className='empty';host.textContent='No transfers recorded yet.';return;}
  host.className='';
  host.innerHTML=items.map(item=>{
    const ok=item.status==='success',kind=item.kind==='upload'?'Upload':'Download';
    const when=Number.isFinite(Number(item.timestamp))?new Date(item.timestamp).toLocaleString():'—';
    return '<div class="activity-row"><div class="bubble">'+(ok?'✓':'!')+'</div><div style="min-width:0;flex:1"><p>'+esc(kind+' · '+String(item.name||'File'))+'</p><small>'+esc(formatBytes(item.size||0))+' · '+esc(when)+' · '+(ok?'Completed':'Failed')+'</small></div><span class="tag">'+(ok?'Done':'Failed')+'</span></div>';
  }).join('');
}
if(window.ovdtDrive){
  document.querySelector('.status').innerHTML='<i class="dot"></i> Checking Telegram…';
  document.querySelector('.profile small').textContent='Windows desktop app';
  document.querySelector('.quick-panel').style.display='none';
  document.querySelector('.stat-foot').textContent='Connect Telegram to load real files';
  window.ovdtDrive.getTransferHistory().then(renderTransferHistory).catch(()=>{});
  window.ovdtDrive.onTransferHistory?.(renderTransferHistory);
  window.ovdtDrive.getTelegramStatus().then(async status=>{
    if(status.connected){setTelegramConnected();}
    else if(status.saved){
      try{await window.ovdtDrive.resumeTelegram();setTelegramConnected();say('Telegram session restored automatically. Choose your storage chat to continue.');}
      catch(error){setTelegramDisconnected();say('Automatic reconnect needs attention: '+(error.message||'Please reconnect Telegram.'));}
    }else{
      setTelegramDisconnected();
      if(!status.configured)say('Telegram sign-in is not configured in this build. Please install the publisher-configured Windows build.');
    }
  }).catch(()=>{});
}
render();
