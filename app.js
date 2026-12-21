
const DEFAULT_BOOKMARKS = [
  {name:"YouTube",url:"https://www.youtube.com"},
  {name:"Gmail",url:"https://mail.google.com"},
  {name:"ChatGPT",url:"https://chatgpt.com"}
];

const $ = id => document.getElementById(id);

let bookmarks = [];
let draggedIndex = null;
let contextIndex = null;

function tick(){
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString("ru-RU",{
    hour:"2-digit",minute:"2-digit"
  });
  $("date").textContent = now.toLocaleDateString("ru-RU",{
    weekday:"long",day:"numeric",month:"long"
  });
}
tick();
setInterval(tick,1000);

// Google search
$("searchForm").addEventListener("submit",e=>{
  e.preventDefault();
  const q=$("searchInput").value.trim();
  if(q) location.href="https://www.google.com/search?q="+encodeURIComponent(q);
});

document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){
    closeModals();
    hideContextMenu();
  }
  if(e.key==="/" && !["INPUT","TEXTAREA"].includes(document.activeElement.tagName)){
    e.preventDefault();
    $("searchInput").focus();
  }
});

function normalizeUrl(value){
  let v=value.trim();
  if(!/^https?:\/\//i.test(v)) v="https://"+v;
  const u=new URL(v);
  if(!["http:","https:"].includes(u.protocol)) throw new Error();
  return u.href;
}

// Bookmarks
function renderBookmarks(){
  const grid=$("bookmarkGrid");
  grid.innerHTML="";

  if(!bookmarks.length){
    const hint = document.createElement("div");
hint.className = "empty-hint";
hint.textContent = "Здесь пока пусто. Нажми «Добавить», чтобы сохранить сайт.";
grid.appendChild(hint);
    return;
  }

  bookmarks.forEach((item,index)=>{
    const a=document.createElement("a");
    a.className="bookmark";
    a.href=item.url;
    a.draggable=true;

    a.addEventListener("dragstart",e=>{
      draggedIndex=index;
      a.classList.add("dragging");
      e.dataTransfer.effectAllowed="move";
    });

    a.addEventListener("dragend",()=>{
      draggedIndex=null;
      a.classList.remove("dragging");
      document.querySelectorAll(".drag-over").forEach(x=>x.classList.remove("drag-over"));
    });

    a.addEventListener("dragover",e=>{
      e.preventDefault();
      a.classList.add("drag-over");
    });

    a.addEventListener("dragleave",()=>{
      a.classList.remove("drag-over");
    });

    a.addEventListener("drop",e=>{
      e.preventDefault();
      a.classList.remove("drag-over");

      if(draggedIndex===null || draggedIndex===index) return;

      const moved=bookmarks.splice(draggedIndex,1)[0];
      bookmarks.splice(index,0,moved);
      saveBookmarks();
    });

    a.addEventListener("contextmenu",e=>{
      e.preventDefault();
      showContextMenu(e.clientX,e.clientY,index);
    });

    const name=document.createElement("span");
    name.className="site-name";
    name.textContent=item.name;

    const menu=document.createElement("button");
    menu.className="bookmark-menu";
    menu.type="button";
    menu.textContent="⋯";
    menu.title="Действия с закладкой";

    menu.addEventListener("click",e=>{
      e.preventDefault();
      e.stopPropagation();
      const r=menu.getBoundingClientRect();
      showContextMenu(r.right,r.bottom,index);
    });

    a.append(name,menu);
    grid.appendChild(a);
  });
}

async function saveBookmarks(){
  await chrome.storage.local.set({bookmarks});
  renderBookmarks();
}

// Context menu
function showContextMenu(x,y,index){
  hideContextMenu();
  contextIndex=index;

  const menu=document.createElement("div");
  menu.className="context-menu";
  menu.id="bookmarkContextMenu";

  menu.innerHTML=`
    <button type="button" data-action="edit">Изменить</button>
    <button type="button" class="danger" data-action="delete">Удалить</button>
  `;

  document.body.appendChild(menu);

  const rect=menu.getBoundingClientRect();

  menu.style.left=Math.max(8,Math.min(x,innerWidth-rect.width-8))+"px";
  menu.style.top=Math.max(8,Math.min(y,innerHeight-rect.height-8))+"px";

  menu.addEventListener("click",async e=>{
    const action=e.target.closest("button")?.dataset.action;
    if(!action) return;

    const indexToEdit=contextIndex;
    const item=bookmarks[indexToEdit];

    hideContextMenu();

    if(action==="delete"){
      bookmarks.splice(indexToEdit,1);
      await saveBookmarks();
    }

    if(action==="edit"){
      $("bookmarkForm").reset();
      $("bookmarkModalTitle").textContent="Изменить закладку";
      $("bookmarkName").value=item.name;
      $("bookmarkUrl").value=item.url;
      $("bookmarkForm").dataset.editIndex=String(indexToEdit);

      openModal("bookmarkModalBackdrop");
      $("bookmarkName").focus();
    }
  });
}

function hideContextMenu(){
  document.getElementById("bookmarkContextMenu")?.remove();
  contextIndex=null;
}

document.addEventListener("click",e=>{
  if(!e.target.closest(".context-menu")) hideContextMenu();
});

// Modals
function openModal(id){
  $(id).hidden=false;
}

function closeModals(){
  $("modalBackdrop").hidden=true;
  $("bookmarkModalBackdrop").hidden=true;
}

$("customizeBtn").addEventListener("click",()=>openModal("modalBackdrop"));
$("closeModal").addEventListener("click",closeModals);

$("modalBackdrop").addEventListener("click",e=>{
  if(e.target===$("modalBackdrop")) closeModals();
});

$("addBookmarkBtn").addEventListener("click",()=>{
  $("bookmarkForm").reset();
  delete $("bookmarkForm").dataset.editIndex;
  $("bookmarkModalTitle").textContent="Новая закладка";
  openModal("bookmarkModalBackdrop");
  $("bookmarkName").focus();
});

$("closeBookmarkModal").addEventListener("click",closeModals);
$("cancelBookmark").addEventListener("click",closeModals);

$("bookmarkModalBackdrop").addEventListener("click",e=>{
  if(e.target===$("bookmarkModalBackdrop")) closeModals();
});

$("bookmarkForm").addEventListener("submit",async e=>{
  e.preventDefault();

  try{
    const url=normalizeUrl($("bookmarkUrl").value);
    const name=$("bookmarkName").value.trim()||new URL(url).hostname;
    const editIndex=$("bookmarkForm").dataset.editIndex;

    if(bookmarks.some((b,i)=>b.url===url && String(i)!==editIndex)){
      alert("Этот сайт уже есть в закладках.");
      return;
    }

    if(editIndex!==undefined){
      bookmarks[Number(editIndex)]={...bookmarks[Number(editIndex)],name,url};
      delete $("bookmarkForm").dataset.editIndex;
    }else{
      bookmarks.push({name,url});
    }

    await saveBookmarks();
    closeModals();
    $("bookmarkModalTitle").textContent="Новая закладка";

  }catch{
    alert("Проверь адрес сайта. Например: https://example.com");
  }
});

// IndexedDB: persistent local backgrounds
function openDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open("dark-start-db",1);

    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains("assets")){
        req.result.createObjectStore("assets");
      }
    };

    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(req.error);
  });
}

async function saveAsset(key,value){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const tx=db.transaction("assets","readwrite");
    tx.objectStore("assets").put(value,key);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}

async function getAsset(key){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const req=db.transaction("assets").objectStore("assets").get(key);
    req.onsuccess=()=>resolve(req.result||null);
    req.onerror=()=>reject(req.error);
  });
}

async function deleteAsset(key){
  const db=await openDB();

  return new Promise((resolve,reject)=>{
    const tx=db.transaction("assets","readwrite");
    tx.objectStore("assets").delete(key);
    tx.oncomplete=()=>resolve();
    tx.onerror=()=>reject(tx.error);
  });
}

async function clearMedia(){
  await Promise.all([
    deleteAsset("background"),
    deleteAsset("backgroundHtml")
  ]);

  $("backdrop").style.backgroundImage="none";
  $("htmlBackgroundFrame").srcdoc="";
}

function setColor(color,save=true){
  document.documentElement.style.setProperty("--bg",color);
  $("backdrop").style.backgroundColor=color;

  document.querySelectorAll(".swatch").forEach(s=>{
    s.classList.toggle("active",s.dataset.color.toLowerCase()===color.toLowerCase());
  });

  if(save){
    clearMedia();
    chrome.storage.local.set({backgroundColor:color});
  }
}

// Color selection
document.querySelectorAll(".swatch").forEach(s=>{
  s.addEventListener("click",()=>setColor(s.dataset.color));
});

$("colorPicker").addEventListener("input",e=>{
  setColor(e.target.value);
});

// Image background
$("backgroundFile").addEventListener("change",async e=>{
  const file=e.target.files[0];
  if(!file) return;

  if(!file.type.startsWith("image/")){
    alert("Выбери файл изображения.");
    return;
  }

  if(file.size>8*1024*1024){
    alert("Изображение слишком большое. Максимум — 8 МБ.");
    return;
  }

  try{
    const dataUrl=await new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=reject;
      reader.readAsDataURL(file);
    });

    await clearMedia();
    await saveAsset("background",dataUrl);

    $("backdrop").style.backgroundImage=`url("${dataUrl}")`;
    chrome.storage.local.set({backgroundColor:null});

  }catch{
    alert("Не удалось сохранить изображение.");
  }

  e.target.value="";
});

// HTML background
$("htmlBackgroundFile").addEventListener("change",async e=>{
  const file=e.target.files[0];
  if(!file) return;

  if(file.size>2*1024*1024){
    alert("HTML-файл слишком большой. Максимум — 2 МБ.");
    e.target.value="";
    return;
  }

  try{
    const html=await file.text();

    if(!html.trim()){
      alert("HTML-файл пустой.");
      return;
    }

    await clearMedia();
    await saveAsset("backgroundHtml",html);

    $("htmlBackgroundFrame").srcdoc=html;
    chrome.storage.local.set({backgroundColor:null});

  }catch{
    alert("Не удалось загрузить HTML-страницу.");
  }

  e.target.value="";
});

// Reset background
$("removeBackground").addEventListener("click",async()=>{
  await clearMedia();
  setColor("#212121",false);

  $("colorPicker").value="#212121";
  chrome.storage.local.set({backgroundColor:"#212121"});
});

// Initial loading
async function load(){
  const data=await chrome.storage.local.get(["bookmarks","backgroundColor"]);

  bookmarks=Array.isArray(data.bookmarks)
    ?data.bookmarks
    :DEFAULT_BOOKMARKS.slice();

  if(!data.bookmarks){
    await chrome.storage.local.set({bookmarks});
  }

  if(data.backgroundColor){
    setColor(data.backgroundColor,false);
    $("colorPicker").value=data.backgroundColor;
  }

  try{
    const html=await getAsset("backgroundHtml");

    if(html){
      $("htmlBackgroundFrame").srcdoc=html;
    }else{
      const image=await getAsset("background");

      if(image){
        $("backdrop").style.backgroundImage=`url("${image}")`;
      }
    }
  }catch(error){
    console.error("Background loading error:",error);
  }

  renderBookmarks();
}

load();
