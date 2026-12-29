import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { config } from './config.js';

const setupNotice=document.querySelector('#setup-notice');
const loginPanel=document.querySelector('#login-panel');
const dashboard=document.querySelector('#dashboard');
const loginStatus=document.querySelector('#login-status');
const formStatus=document.querySelector('#form-status');
const listStatus=document.querySelector('#list-status');
const productList=document.querySelector('#product-list');
const hasConnection=Boolean(config.supabaseUrl&&config.supabasePublishableKey);
const supabase=hasConnection?createClient(config.supabaseUrl,config.supabasePublishableKey):null;
let products=[];
let productCollectionFilter='all';
let productAvailabilityFilter='all';
let editingProductId=null;
let photoPreviewURL='';
let collectionPhotos=[];
let collectionPhotoTableReady=false;
let collectionOrderSaving=false;
let collectionOrderColumnReady=true;
let collectionPhotoPreviewURL='';
let galleryPhotos=[];
let galleryTableReady=false;
let selectedGalleryURLs=[];
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function brandMarkup(name){const words=(name||'GOOD THINGS').trim().split(/\s+/);const first=words.shift()||'GOOD';const rest=words.join(' ');return `${esc(first)}${rest?` <span>${esc(rest)}</span>`:''}<i>®</i>`}
const money=value=>{try{return new Intl.NumberFormat(undefined,{style:'currency',currency:config.currency||'USD'}).format(Number(value)||0)}catch{return `${Number(value||0).toFixed(2)} ${config.currency||'USD'}`}};
document.title=`${config.shopName||'GOOD THINGS'} · Menu Admin`;
document.querySelector('.wordmark').innerHTML=brandMarkup(config.shopName);
function status(text,kind=''){loginStatus.textContent=text;loginStatus.className=`admin-status ${kind}`}
function formMessage(text,kind=''){formStatus.textContent=text;formStatus.className=`admin-status ${kind}`}
function setPhotoPreview(url,caption){
  const preview=document.querySelector('#current-photo-preview');
  preview.hidden=!url;
  document.querySelector('#current-photo-image').src=url||'';
  document.querySelector('#current-photo-caption').textContent=caption||'';
}
function previewSelectedPhoto(event){
  const file=event.target.files?.[0];
  if(photoPreviewURL){URL.revokeObjectURL(photoPreviewURL);photoPreviewURL=''}
  if(file){photoPreviewURL=URL.createObjectURL(file);setPhotoPreview(photoPreviewURL,`Selected: ${file.name}`);return}
  const product=products.find(item=>item.id===editingProductId);
  setPhotoPreview(product?.image_url||'',product?.image_url?'Current photo · choose a new one to replace it':'');
}
function resetProductForm(){
  if(photoPreviewURL){URL.revokeObjectURL(photoPreviewURL);photoPreviewURL=''}
  selectedGalleryURLs.forEach(url=>URL.revokeObjectURL(url));selectedGalleryURLs=[];
  editingProductId=null;
  document.querySelector('#product-form').reset();
  formMessage('');
  document.querySelector('#product-form-title').textContent='Add a product';
  document.querySelector('#save-product').textContent='Save product';
  document.querySelector('#cancel-add').textContent='Cancel';
  document.querySelector('#photo-help').textContent='Choose a photo for this product.';
  setPhotoPreview('','');
  document.querySelector('#selected-gallery-preview').innerHTML='';
  document.querySelector('#clear-gallery-selection').hidden=true;
  renderGalleryInputState();
  renderCurrentGalleryPhotos();
}

if(!hasConnection){setupNotice.classList.remove('admin-hidden');setupNotice.innerHTML='This admin page is ready, but it is not connected to a database yet. Follow <b>SETUP.md</b> to create your Supabase project, run the included database script, and add its Project URL and Publishable key to <b>config.js</b>.';document.querySelector('#login-button').disabled=true;status('Connect Supabase to enable sign-in.');}
else {
  document.querySelector('#currency-label').textContent=config.currency||'USD';
  document.querySelector('#login-button').addEventListener('click',signIn);
  document.querySelector('#password').addEventListener('keydown',event=>{if(event.key==='Enter')signIn()});
  document.querySelector('#logout-button').addEventListener('click',async()=>{await supabase.auth.signOut();showLogin();});
  document.querySelector('#add-toggle').addEventListener('click',()=>{
    if(editingProductId){
      resetProductForm();
      document.querySelector('#add-panel').classList.add('open');
      document.querySelector('#add-panel').scrollIntoView({behavior:'smooth',block:'start'});
      return;
    }
    document.querySelector('#add-panel').classList.toggle('open');
  });
  document.querySelector('#cancel-add').addEventListener('click',()=>{document.querySelector('#add-panel').classList.remove('open');resetProductForm();formMessage('')});
  document.querySelector('#product-form').addEventListener('submit',saveProduct);
  document.querySelector('#product-image').addEventListener('change',previewSelectedPhoto);
  document.querySelector('#product-gallery-images').addEventListener('change',previewGallerySelection);
  document.querySelector('#clear-gallery-selection').addEventListener('click',clearGallerySelection);
  document.querySelector('#collection-photo-form').addEventListener('submit',saveCollectionPhoto);
  document.querySelector('#collection-photo-name').addEventListener('change',()=>{
    const input=document.querySelector('#collection-photo-file');input.value='';
    if(collectionPhotoPreviewURL){URL.revokeObjectURL(collectionPhotoPreviewURL);collectionPhotoPreviewURL=''}
    showSavedCollectionPhoto();
  });
  document.querySelector('#collection-photo-file').addEventListener('change',previewCollectionPhoto);
  document.querySelector('#remove-collection-photo').addEventListener('click',removeCollectionPhoto);
  const {data:{session}}=await supabase.auth.getSession();
  if(session) await showDashboard(session.user);
}

async function signIn(){
  const email=document.querySelector('#email').value.trim();
  const password=document.querySelector('#password').value;
  if(!email||!password){status('Enter the email and password for your admin account.','error');return}
  const button=document.querySelector('#login-button');button.disabled=true;status('Signing in…');
  const {data,error}=await supabase.auth.signInWithPassword({email,password});button.disabled=false;
  if(error){status(error.message,'error');return}
  const {data:isAdmin,error:adminError}=await supabase.rpc('is_menu_admin');
  if(adminError||!isAdmin){await supabase.auth.signOut();status('This account does not have menu admin access yet. Add its user ID to the menu_admins table using SETUP.md.','error');return}
  await showDashboard(data.user);
}
function showLogin(){dashboard.classList.add('admin-hidden');loginPanel.classList.remove('admin-hidden');status('')}
async function showDashboard(user){
  const {data:isAdmin,error}=await supabase.rpc('is_menu_admin');
  if(error||!isAdmin){await supabase.auth.signOut();showLogin();status('This account does not have menu admin access. Check the menu_admins setup step.','error');return}
  loginPanel.classList.add('admin-hidden');dashboard.classList.remove('admin-hidden');
  document.querySelector('#signed-in').textContent=`Signed in as ${user.email}`;
  await loadProducts();
  await loadCollectionPhotos();
}
async function loadProducts(){
  listStatus.textContent='Loading products…';
  const {data,error}=await supabase.from('products').select('*').order('display_order').order('name');
  if(error){listStatus.textContent=error.message;return}
  products=data||[];
  const galleryResult=await supabase.from('product_gallery_images').select('id,product_id,image_url,storage_path,display_order').order('display_order').order('created_at');
  galleryTableReady=!galleryResult.error;galleryPhotos=galleryTableReady?(galleryResult.data||[]):[];
  listStatus.textContent=products.length?`${products.length} ${products.length===1?'product':'products'} · use the collection filter above to find items.`:'No products yet. Add your first one above.';
  renderProducts();
  renderCollectionPhotoOptions();
  renderGalleryInputState();
  renderCurrentGalleryPhotos();
}
function renderProducts(){
  const collectionOptions=document.querySelector('#collection-options');
  const collectionNames=[...new Set(products.map(p=>(p.collection||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  if(collectionOptions) collectionOptions.innerHTML=collectionNames.map(name=>`<option value="${esc(name)}"></option>`).join('');
  const filter=document.querySelector('#product-collection-filter');
  if(filter){const previous=productCollectionFilter;filter.innerHTML='<option value="all">All collections</option>'+collectionNames.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');productCollectionFilter=collectionNames.includes(previous)?previous:'all';filter.value=productCollectionFilter;filter.onchange=()=>{productCollectionFilter=filter.value;renderProducts()}}
  const availabilityFilter=document.querySelector('#product-availability-filter');
  if(availabilityFilter){availabilityFilter.value=productAvailabilityFilter;availabilityFilter.onchange=()=>{productAvailabilityFilter=availabilityFilter.value;renderProducts()}}
  const visibleProducts=products.filter(product=>(productCollectionFilter==='all'||(product.collection||'').trim()===productCollectionFilter)&&(productAvailabilityFilter==='all'||product.stock_status===productAvailabilityFilter));
  productList.innerHTML=visibleProducts.map(p=>`<article class="admin-product" data-id="${p.id}"><img class="admin-thumb" src="${esc(p.image_url||'')}" alt="" onerror="this.classList.add('image-load-failed')"><div><div class="admin-product-name">${esc(p.name)}</div><div class="admin-product-sub">${p.product_code?`CODE ${esc(p.product_code)} · `:''}${esc(p.category||'Products')}${p.collection?` · ${esc(p.collection)}`:''}</div></div><select class="stock-select" aria-label="Availability for ${esc(p.name)}"><option value="available" ${p.stock_status==='available'?'selected':''}>Available</option><option value="out" ${p.stock_status==='out'?'selected':''}>Out of stock</option><option value="preorder" ${p.stock_status==='preorder'?'selected':''}>Pre-order</option><option value="restocking" ${p.stock_status==='restocking'?'selected':''}>Restocking Soon</option></select><span class="admin-price">${Number(p.compare_at_price)>Number(p.price)?`<s>${money(p.compare_at_price)}</s><br><strong>${money(p.price)}</strong>`:money(p.price)}</span><div class="admin-actions admin-product-actions"><button class="admin-button secondary edit-product" type="button">Edit</button><button class="admin-button danger delete-product" type="button">Delete</button></div></article>`).join('');
  productList.querySelectorAll('.stock-select').forEach(select=>select.addEventListener('change',async event=>{
    const id=event.target.closest('.admin-product').dataset.id;const nextStatus=event.target.value;event.target.disabled=true;
    const {error}=await supabase.from('products').update({stock_status:nextStatus}).eq('id',id);
    if(error){listStatus.textContent=`Could not update stock: ${error.message}`;await loadProducts();return}
    products=products.map(product=>product.id===id?{...product,stock_status:nextStatus}:product);
    renderProducts();listStatus.textContent='Availability saved. The public menu will refresh within about 20 seconds.';
  }));
  productList.querySelectorAll('.edit-product').forEach(button=>button.addEventListener('click',()=>editProduct(button.closest('.admin-product').dataset.id)));
  productList.querySelectorAll('.delete-product').forEach(button=>button.addEventListener('click',()=>deleteProduct(button.closest('.admin-product').dataset.id)));
}
function getCollectionNames(){
  const names=[...new Set(products.map(product=>(product.collection||'').trim()).filter(Boolean))];
  const order=new Map(collectionPhotos.map(photo=>[photo.collection_name,Number(photo.display_order)||0]));
  return names.sort((a,b)=>{
    const aOrder=order.has(a)?order.get(a):Number.MAX_SAFE_INTEGER;
    const bOrder=order.has(b)?order.get(b):Number.MAX_SAFE_INTEGER;
    return aOrder-bOrder||a.localeCompare(b);
  });
}
function renderCollectionOrder(){
  const list=document.querySelector('#collection-order-list');
  if(!list)return;
  const names=getCollectionNames();
  list.innerHTML=names.map((name,index)=>`<div class="collection-order-row"><strong>${esc(name)}</strong><div class="admin-order-controls"><button class="move-collection" type="button" data-index="${index}" data-direction="-1" aria-label="Move ${esc(name)} up" title="Move up" ${index===0||collectionOrderSaving||!collectionOrderColumnReady?'disabled':''}>↑</button><button class="move-collection" type="button" data-index="${index}" data-direction="1" aria-label="Move ${esc(name)} down" title="Move down" ${index===names.length-1||collectionOrderSaving||!collectionOrderColumnReady?'disabled':''}>↓</button></div></div>`).join('')||'<p class="admin-status">Collections will appear here when products are assigned to them.</p>';
  list.querySelectorAll('.move-collection').forEach(button=>button.addEventListener('click',()=>moveCollection(Number(button.dataset.index),Number(button.dataset.direction))));
}
async function moveCollection(index,direction){
  const names=getCollectionNames();
  const target=index+direction;
  if(target<0||target>=names.length||collectionOrderSaving)return;
  [names[index],names[target]]=[names[target],names[index]];
  collectionOrderSaving=true;
  const message=document.querySelector('#collection-photo-status');
  message.textContent='Saving collection order…';message.className='admin-status';renderCollectionOrder();
  try{
    for(const [position,name] of names.entries()){
      const existing=collectionPhotos.find(photo=>photo.collection_name===name);
      const result=existing
        ? await supabase.from('menu_collection_images').update({display_order:position}).eq('collection_name',name)
        : await supabase.from('menu_collection_images').insert({collection_name:name,image_url:'',storage_path:'',display_order:position});
      if(result.error)throw result.error;
    }
    await loadCollectionPhotos();
    message.textContent='Collection order saved. The public menu will refresh shortly.';message.className='admin-status success';
  }catch(error){
    message.textContent=`Could not save collection order: ${error.message}`;message.className='admin-status error';
    await loadCollectionPhotos();
  }finally{collectionOrderSaving=false;renderCollectionOrder()}
}
function renderCollectionPhotoOptions(){
  const select=document.querySelector('#collection-photo-name');
  if(!select)return;
  const previous=select.value;
  const names=getCollectionNames();
  const options=['All Collections',...names];
  select.innerHTML='<option value="">Choose a collection</option>'+options.map(name=>`<option value="${esc(name)}">${esc(name)}</option>`).join('');
  select.value=options.includes(previous)?previous:'';
  if(!select.value&&names.length)select.value=names[0];
  const disabled=!collectionPhotoTableReady||!select.value;
  document.querySelector('#collection-photo-file').disabled=disabled;
  document.querySelector('#save-collection-photo').disabled=disabled;
  showSavedCollectionPhoto();renderCollectionOrder();
}
function renderGalleryInputState(){
  const input=document.querySelector('#product-gallery-images');
  if(!input)return;
  input.disabled=!galleryTableReady;
  document.querySelector('#gallery-help').textContent=galleryTableReady
    ?'The cover photo is shown first. Extra photos appear in the product viewer; each can be up to 5 MB.'
    :'Run supabase/add-product-gallery.sql once in Supabase SQL Editor to enable extra photos.';
}
function renderCurrentGalleryPhotos(){
  const container=document.querySelector('#current-gallery-photos');
  if(!container)return;
  const current=galleryPhotos.filter(photo=>photo.product_id===editingProductId);
  container.innerHTML=current.map((photo,index)=>`<figure class="gallery-photo-item"><img src="${esc(photo.image_url)}" alt="Product gallery photo ${index+1}" onerror="this.classList.add('image-load-failed')"><button class="gallery-photo-remove" type="button" data-gallery-photo-id="${esc(photo.id)}" aria-label="Remove gallery photo ${index+1}">×</button></figure>`).join('');
  container.querySelectorAll('.gallery-photo-remove').forEach(button=>button.addEventListener('click',()=>removeGalleryPhoto(button.dataset.galleryPhotoId)));
}
function previewGallerySelection(event){
  const files=[...(event.target.files||[])];
  const invalid=files.find(file=>file.size>5*1024*1024||!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type));
  if(files.length>10||invalid){
    clearGallerySelection();
    formMessage(files.length>10?'Choose up to 10 extra photos at a time.':'Each extra photo must be JPG, PNG, WebP, or GIF and no larger than 5 MB.','error');
    return;
  }
  selectedGalleryURLs.forEach(url=>URL.revokeObjectURL(url));
  selectedGalleryURLs=files.map(file=>URL.createObjectURL(file));
  document.querySelector('#selected-gallery-preview').innerHTML=files.map((file,index)=>`<figure class="gallery-photo-item"><img src="${selectedGalleryURLs[index]}" alt="Selected product photo ${index+1}"><figcaption>${esc(file.name)}</figcaption></figure>`).join('');
  document.querySelector('#clear-gallery-selection').hidden=!files.length;
  formMessage('');
}
function clearGallerySelection(){
  document.querySelector('#product-gallery-images').value='';
  selectedGalleryURLs.forEach(url=>URL.revokeObjectURL(url));selectedGalleryURLs=[];
  document.querySelector('#selected-gallery-preview').innerHTML='';
  document.querySelector('#clear-gallery-selection').hidden=true;
}
async function removeGalleryPhoto(id){
  const photo=galleryPhotos.find(item=>item.id===id);
  if(!photo||!confirm('Remove this product photo from its gallery?'))return;
  const {error}=await supabase.from('product_gallery_images').delete().eq('id',id);
  if(error){formMessage(`Could not remove gallery photo: ${error.message}`,'error');return}
  if(photo.storage_path)await supabase.storage.from('product-images').remove([photo.storage_path]);
  galleryPhotos=galleryPhotos.filter(item=>item.id!==id);
  renderCurrentGalleryPhotos();
  formMessage('Gallery photo removed.','success');
}
function setCollectionPhotoPreview(url,caption){
  const preview=document.querySelector('#collection-photo-preview');
  preview.hidden=!url;
  document.querySelector('#collection-photo-preview-image').src=url||'';
  document.querySelector('#collection-photo-preview-caption').textContent=caption||'';
}
function showSavedCollectionPhoto(){
  const name=document.querySelector('#collection-photo-name')?.value||'';
  const saved=collectionPhotos.find(photo=>photo.collection_name===name);
  const file=document.querySelector('#collection-photo-file')?.files?.[0];
  const remove=document.querySelector('#remove-collection-photo');
  if(remove)remove.disabled=!collectionPhotoTableReady||!saved;
  if(file&&collectionPhotoPreviewURL){setCollectionPhotoPreview(collectionPhotoPreviewURL,`Selected: ${file.name}`);return}
  setCollectionPhotoPreview(saved?.image_url||'',saved?.image_url?'Current collection photo · choose another to replace it':'');
}
function previewCollectionPhoto(event){
  const file=event.target.files?.[0];
  if(collectionPhotoPreviewURL){URL.revokeObjectURL(collectionPhotoPreviewURL);collectionPhotoPreviewURL=''}
  if(file){collectionPhotoPreviewURL=URL.createObjectURL(file);setCollectionPhotoPreview(collectionPhotoPreviewURL,`Selected: ${file.name}`);return}
  showSavedCollectionPhoto();
}
async function loadCollectionPhotos(){
  const message=document.querySelector('#collection-photo-status');
  let {data,error}=await supabase.from('menu_collection_images').select('collection_name,image_url,storage_path,display_order').order('display_order').order('collection_name');
  collectionOrderColumnReady=true;
  if(error&&/display_order/i.test(error.message||'')){
    const fallback=await supabase.from('menu_collection_images').select('collection_name,image_url,storage_path').order('collection_name');
    data=fallback.data?.map(photo=>({...photo,display_order:null}));error=fallback.error;collectionOrderColumnReady=false;
  }
  if(error){
    collectionPhotoTableReady=false;collectionPhotos=[];
    renderCollectionPhotoOptions();
    message.textContent='Collection photos and ordering need their Supabase setup SQL. Run the migrations listed in SETUP.md.';
    message.className='admin-status error';
    renderCollectionPhotoOptions();return;
  }
  collectionPhotoTableReady=true;collectionPhotos=data||[];
  message.textContent=collectionOrderColumnReady?'Collection photos appear on the public menu automatically.':'Run supabase/add-collection-order.sql to enable collection reordering.';message.className=collectionOrderColumnReady?'admin-status':'admin-status error';
  renderCollectionPhotoOptions();
}
async function saveCollectionPhoto(event){
  event.preventDefault();
  const name=document.querySelector('#collection-photo-name').value;
  const file=document.querySelector('#collection-photo-file').files?.[0];
  const button=document.querySelector('#save-collection-photo');
  const message=document.querySelector('#collection-photo-status');
  if(!collectionPhotoTableReady){message.textContent='Run supabase/add-collection-photos.sql in your Supabase SQL Editor before uploading collection photos.';message.className='admin-status error';return}
  if(!name||!file){message.textContent='Choose a collection and photo first.';message.className='admin-status error';return}
  if(file.size>5*1024*1024){message.textContent='That image is larger than 5 MB. Please choose a smaller photo.';message.className='admin-status error';return}
  const previous=collectionPhotos.find(photo=>photo.collection_name===name);
  button.disabled=true;button.textContent='Saving photo…';message.textContent='Uploading collection photo…';message.className='admin-status';
  const safeName=file.name.toLowerCase().replace(/[^a-z0-9.-]+/g,'-');
  const path=`collections/${crypto.randomUUID()}-${safeName}`;
  const {error:uploadError}=await supabase.storage.from('product-images').upload(path,file,{contentType:file.type,upsert:false});
  if(uploadError){message.textContent=`Photo upload failed: ${uploadError.message}`;message.className='admin-status error';button.disabled=false;button.textContent='Save collection photo';return}
  const imageURL=supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl;
  const {error}=await supabase.from('menu_collection_images').upsert({collection_name:name,image_url:imageURL,storage_path:path,updated_at:new Date().toISOString()},{onConflict:'collection_name'});
  if(error){await supabase.storage.from('product-images').remove([path]);message.textContent=`Could not save collection photo: ${error.message}`;message.className='admin-status error';button.disabled=false;button.textContent='Save collection photo';return}
  if(previous?.storage_path)await supabase.storage.from('product-images').remove([previous.storage_path]);
  if(collectionPhotoPreviewURL){URL.revokeObjectURL(collectionPhotoPreviewURL);collectionPhotoPreviewURL=''}
  document.querySelector('#collection-photo-file').value='';
  await loadCollectionPhotos();
  message.textContent=`${name} photo saved. It will appear on the public menu shortly.`;message.className='admin-status success';
  button.textContent='Save collection photo';
}
async function removeCollectionPhoto(){
  const name=document.querySelector('#collection-photo-name').value;
  const photo=collectionPhotos.find(item=>item.collection_name===name);
  if(!photo||!confirm(`Remove the photo for “${name}”?`))return;
  const message=document.querySelector('#collection-photo-status');
  const {error}=await supabase.from('menu_collection_images').delete().eq('collection_name',name);
  if(error){message.textContent=`Could not remove collection photo: ${error.message}`;message.className='admin-status error';return}
  if(photo.storage_path)await supabase.storage.from('product-images').remove([photo.storage_path]);
  await loadCollectionPhotos();
  message.textContent=`${name} photo removed.`;message.className='admin-status success';
}
async function saveProduct(event){
  event.preventDefault();
  const form=event.currentTarget;
  const button=document.querySelector('#save-product');
  const values=new FormData(form);
  const productBeingEdited=products.find(item=>item.id===editingProductId);
  const coverFile=values.get('image');
  const extraFiles=[...(form.elements.gallery_images.files||[])];
  const restoreButton=()=>{button.disabled=false;button.textContent=productBeingEdited?'Save changes':'Save product'};
  if(coverFile?.size>5*1024*1024){formMessage('The cover photo is larger than 5 MB. Choose a smaller photo.','error');return}
  if(extraFiles.length&&!galleryTableReady){formMessage('Run supabase/add-product-gallery.sql in Supabase SQL Editor before adding extra photos.','error');return}
  if(extraFiles.length>10){formMessage('Choose up to 10 extra photos at a time.','error');return}
  const invalidExtra=extraFiles.find(file=>file.size>5*1024*1024||!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type));
  if(invalidExtra){formMessage('Each extra photo must be JPG, PNG, WebP, or GIF and no larger than 5 MB.','error');return}
  button.disabled=true;
  button.textContent=productBeingEdited?'Saving changes…':'Saving…';
  formMessage(productBeingEdited?'Saving product changes…':'Saving product…');
  let imageURL=productBeingEdited?.image_url||'';
  const uploadedExtraPhotos=[];
  let uploadedCoverPath='';
  if(coverFile&&coverFile.size){
    const safeName=coverFile.name.toLowerCase().replace(/[^a-z0-9.-]+/g,'-').slice(-100);
    uploadedCoverPath=`${crypto.randomUUID()}-${safeName}`;
    const {error:uploadError}=await supabase.storage.from('product-images').upload(uploadedCoverPath,coverFile,{contentType:coverFile.type,upsert:false});
    if(uploadError){
      formMessage(`Photo upload failed: ${uploadError.message}`,'error');
      restoreButton();return;
    }
    imageURL=supabase.storage.from('product-images').getPublicUrl(uploadedCoverPath).data.publicUrl;
  }
  for(const file of extraFiles){
    const safeName=file.name.toLowerCase().replace(/[^a-z0-9.-]+/g,'-').slice(-100);
    const path=`product-gallery/${crypto.randomUUID()}-${safeName}`;
    const {error:uploadError}=await supabase.storage.from('product-images').upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError){
      await supabase.storage.from('product-images').remove([...uploadedExtraPhotos.map(photo=>photo.storage_path),...(uploadedCoverPath?[uploadedCoverPath]:[])]);
      formMessage(`Gallery photo upload failed: ${uploadError.message}`,'error');restoreButton();return;
    }
    uploadedExtraPhotos.push({file,storage_path:path,image_url:supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl});
  }
  const record={
    name:String(values.get('name')).trim(),
    category:String(values.get('category')||'Products').trim()||'Products',
    collection:String(values.get('collection')||'').trim(),
    description:String(values.get('description')||'').trim(),
    price:Number(values.get('price')),
    compare_at_price:values.get('compare_at_price')?Number(values.get('compare_at_price')):null,
    stock_status:String(values.get('stock_status')||'available'),
    image_url:imageURL,
    display_order:productBeingEdited?.display_order??products.length
  };
  const productCode=String(values.get('product_code')||'').trim();
  if(productCode) record.product_code=productCode;
  const result=productBeingEdited
    ? await supabase.from('products').update(record).eq('id',productBeingEdited.id)
    : await supabase.from('products').insert(record).select('id').single();
  if(result.error){
    await supabase.storage.from('product-images').remove([...uploadedExtraPhotos.map(photo=>photo.storage_path),...(uploadedCoverPath?[uploadedCoverPath]:[])]);
    restoreButton();
    if(/product_code/i.test(result.error.message||'')&&/(does not exist|schema cache|column)/i.test(result.error.message||'')){
      formMessage('To save product codes, run supabase/add-product-code.sql once in your Supabase SQL Editor, then try again.','error');
      return;
    }
    formMessage(`Could not ${productBeingEdited?'update':'save'} product: ${result.error.message}`,'error');
    return;
  }
  const productId=productBeingEdited?.id||result.data?.id;
  let gallerySaveError='';
  if(uploadedExtraPhotos.length){
    const existingCount=galleryPhotos.filter(photo=>photo.product_id===productId).length;
    const rows=uploadedExtraPhotos.map((photo,index)=>({product_id:productId,image_url:photo.image_url,storage_path:photo.storage_path,display_order:existingCount+index}));
    const {error}=await supabase.from('product_gallery_images').insert(rows);
    if(error){gallerySaveError=error.message;await supabase.storage.from('product-images').remove(uploadedExtraPhotos.map(photo=>photo.storage_path))}
  }
  restoreButton();
  const wasEditing=Boolean(productBeingEdited);
  document.querySelector('#add-panel').classList.remove('open');
  resetProductForm();
  await loadProducts();
  listStatus.textContent=gallerySaveError?`Product saved, but extra photos could not be attached: ${gallerySaveError}`:wasEditing?'Product updated. The public menu will refresh shortly.':'Product saved. It is now on the public menu.';
}
function editProduct(id){
  const product=products.find(item=>item.id===id);
  if(!product)return;
  resetProductForm();
  editingProductId=id;
  const form=document.querySelector('#product-form');
  form.elements.name.value=product.name||'';
  form.elements.product_code.value=product.product_code||'';
  form.elements.category.value=product.category||'Products';
  form.elements.collection.value=product.collection||'';
  form.elements.price.value=product.price??'';
  form.elements.compare_at_price.value=product.compare_at_price??'';
  form.elements.stock_status.value=product.stock_status||'available';
  form.elements.description.value=product.description||'';
  document.querySelector('#product-form-title').textContent='Edit product';
  document.querySelector('#save-product').textContent='Save changes';
  document.querySelector('#cancel-add').textContent='Cancel editing';
  document.querySelector('#photo-help').textContent='Leave the photo empty to keep the current one, or choose another to replace it.';
  setPhotoPreview(product.image_url||'',product.image_url?'Current photo · choose a new one to replace it':'No current photo');
  renderCurrentGalleryPhotos();
  document.querySelector('#add-panel').classList.add('open');
  document.querySelector('#add-panel').scrollIntoView({behavior:'smooth',block:'start'});
  form.elements.name.focus({preventScroll:true});
}
async function deleteProduct(id){
  const product=products.find(p=>p.id===id);if(!product||!confirm(`Remove “${product.name}” from your menu?`))return;
  const galleryPaths=galleryPhotos.filter(photo=>photo.product_id===id&&photo.storage_path).map(photo=>photo.storage_path);
  const {error}=await supabase.from('products').delete().eq('id',id);
  if(error){listStatus.textContent=`Could not remove product: ${error.message}`;return}
  if(galleryPaths.length)await supabase.storage.from('product-images').remove(galleryPaths);
  listStatus.textContent='Product removed from the menu.';await loadProducts();
}
