import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { config } from './config.js';

const grid = document.querySelector('#product-grid');
const filters = document.querySelector('#filters');
const collectionFilters = document.querySelector('#collection-filters');
const searchInput = document.querySelector('#search');
const searchToggle=document.querySelector('#search-toggle');
const searchPanel=document.querySelector('#search-panel');
const searchClose=document.querySelector('#search-close');
const notice = document.querySelector('#notice');
const emptyState = document.querySelector('#empty-state');
const activeHeading = document.querySelector('#active-filter-heading');
const productDialog=document.querySelector('#product-dialog');
const hasConnection = Boolean(config.supabaseUrl && config.supabasePublishableKey);
const supabase = hasConnection ? createClient(config.supabaseUrl, config.supabasePublishableKey) : null;
let products = [];
let activeCategory = 'all';
let activeCollection = 'all';
let searchTerm = '';
let collectionImages=new Map();
let collectionOrder=new Map();
let productGalleryImages=new Map();
let currentProductPhotos=[];
let currentProductPhotoIndex=0;
let photoTouchStartX=null;

const demoProducts = [
  {id:'sample-1',name:'Your first product',category:'Blush',collection:'Snow Ballet',description:'Add your product details in the admin page.',price:14.00,image_url:'',stock_status:'available'},
  {id:'sample-2',name:'Snow Ballet Eyeshadow',category:'Eyeshadow',collection:'Snow Ballet',description:'',price:15.00,compare_at_price:35.00,image_url:'',stock_status:'available'},
  {id:'sample-3',name:'A lovely little extra',category:'Powder',collection:'Bunny Garden',description:'Use the admin page to add your own items.',price:9.00,image_url:'',stock_status:'available'},
  {id:'sample-4',name:'The special one',category:'Eyebrow',collection:'Unicorn',description:'The sample names and prices are just examples.',price:22.00,image_url:'',stock_status:'unavailable'}
];

function escapeHTML(value='') { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
function formatPrice(value) {
  try { return new Intl.NumberFormat(undefined,{style:'currency',currency:config.currency||'USD'}).format(Number(value)||0); }
  catch { return `${config.currency||'$'} ${Number(value||0).toFixed(2)}`; }
}
function displayStatus(status) { return status === 'out' ? 'Out of stock' : status === 'preorder' ? 'Available for pre-order — place your order now.' : 'Unavailable'; }
function brandMarkup(name) {
  const words=(name||'GOOD THINGS').trim().split(/\s+/);
  const first=words.shift()||'GOOD';
  const rest=words.join(' ');
  return `${escapeHTML(first)}${rest?` <span>${escapeHTML(rest)}</span>`:''}<i>®</i>`;
}
function showNotice(message, demo=false) {
  notice.hidden = !message;
  notice.textContent = message;
  notice.classList.toggle('demo-notice', demo);
}
function normalizeCategory(category) {
  return String(category||'Products').trim().replace(/\s+/g,' ').toLocaleLowerCase();
}
function categoryLabel(category) {
  const label=String(category||'Products').trim().replace(/\s+/g,' ').toLocaleLowerCase();
  return label.charAt(0).toLocaleUpperCase()+label.slice(1);
}
function categoryId(category) { return `category-${encodeURIComponent(normalizeCategory(category))}`; }
function availableProducts() {
  return products.filter(product=>{
    const matchesCollection=activeCollection==='all'||(product.collection||'')===activeCollection;
    const text=`${product.name} ${product.product_code||''} ${product.category} ${product.collection||''} ${product.description}`.toLowerCase();
    return matchesCollection&&text.includes(searchTerm);
  });
}
function matchingProducts() {
  return availableProducts().filter(product=>activeCollection==='all'||activeCategory==='all'||normalizeCategory(product.category)===activeCategory);
}

async function loadProducts() {
  if (!supabase) {
    products = demoProducts;
    productGalleryImages=new Map();
    showNotice('Preview mode: connect Supabase to publish your own products and share stock updates with visitors.', true);
    renderFilters(); renderProducts(); return;
  }
  const baseColumns='id,name,category,collection,description,price,compare_at_price,image_url,stock_status,display_order,updated_at';
  let {data,error} = await supabase.from('products').select(`${baseColumns},product_code`).order('display_order').order('name');
  if (error&&/product_code/i.test(error.message||'')&&/(does not exist|schema cache|column)/i.test(error.message||'')) {
    const fallback=await supabase.from('products').select(baseColumns).order('display_order').order('name');
    data=fallback.data?.map(product=>({...product,product_code:''}));
    error=fallback.error;
  }
  if (error) {
    showNotice(`Could not load the menu. ${error.message}`);
    products=[]; renderFilters(); renderProducts(); return;
  }
  products=data||[];
  let {data:collectionImageData,error:collectionImageError}=await supabase.from('menu_collection_images').select('collection_name,image_url,display_order');
  if(collectionImageError&&/display_order/i.test(collectionImageError.message||'')){const fallback=await supabase.from('menu_collection_images').select('collection_name,image_url');collectionImageData=fallback.data?.map(item=>({...item,display_order:null}));collectionImageError=fallback.error}
  collectionImages=new Map((collectionImageError?[]:(collectionImageData||[])).map(item=>[item.collection_name,item.image_url]));
  collectionOrder=new Map((collectionImageError?[]:(collectionImageData||[])).filter(item=>item.display_order!==null).map(item=>[item.collection_name,Number(item.display_order)]));
  const {data:galleryData,error:galleryError}=await supabase.from('product_gallery_images').select('product_id,image_url,display_order').order('display_order').order('created_at');
  productGalleryImages=new Map();
  if(!galleryError)for(const photo of galleryData||[]){const key=String(photo.product_id);const photos=productGalleryImages.get(key)||[];photos.push(photo);productGalleryImages.set(key,photos)}
  showNotice('');
  renderFilters(); renderProducts();
}

function renderFilters() {
  const visibleProducts=availableProducts();
  const categories=[...new Set(visibleProducts.map(p=>normalizeCategory(p.category)).filter(Boolean))];
  const collections=[...new Set(products.map(p=>(p.collection||'').trim()).filter(Boolean))].sort((a,b)=>(collectionOrder.get(a)??Number.MAX_SAFE_INTEGER)-(collectionOrder.get(b)??Number.MAX_SAFE_INTEGER)||a.localeCompare(b));
  if(activeCategory!=='all'&&!categories.includes(activeCategory)) activeCategory='all';
  if(activeCollection!=='all'&&!collections.includes(activeCollection)) activeCollection='all';
  filters.innerHTML=`<button class="filter ${activeCategory==='all'?'active':''}" data-category="all">All types</button>`+categories.map(category=>`<button class="filter ${activeCategory===category?'active':''}" data-category="${escapeHTML(category)}">${escapeHTML(categoryLabel(category))}</button>`).join('');
  collectionFilters.innerHTML=collections.length
    ? `<button class="filter ${activeCollection==='all'?'active':''}" data-collection="all">All collections</button>`+collections.map(collection=>`<button class="filter ${activeCollection===collection?'active':''}" data-collection="${escapeHTML(collection)}">${escapeHTML(collection)}</button>`).join('')
    : '<span class="filter-hint">Collections will appear here when you assign one to a product.</span>';
  renderShowcases(categories, collections);
  filters.querySelectorAll('[data-category]').forEach(button=>button.addEventListener('click',()=>{
    const category=button.dataset.category;
    if(activeCollection!=='all') {
      activeCategory=category;renderFilters();renderProducts();return;
    }
    if(category==='all') {
      setActiveCategory('all');
      const first=grid.querySelector('.category-section');
      if(first) first.scrollIntoView({behavior:'smooth',block:'start'});
      return;
    }
    setActiveCategory(category);
    document.getElementById(categoryId(category))?.scrollIntoView({behavior:'smooth',block:'start'});
  }));
  collectionFilters.querySelectorAll('[data-collection]').forEach(button=>button.addEventListener('click',()=>{
    activeCollection=button.dataset.collection;activeCategory='all';renderFilters();renderProducts();
  }));
}

function renderShowcases(categories, collections) {
  const collectionShowcase=document.querySelector('#collection-showcase');
  const categoryShowcase=document.querySelector('#category-showcase');
  const collectionNames=['All Collections',...collections];
  collectionShowcase.innerHTML=collectionNames.map((name,index)=>{
    const first=products.find(product=>(index===0||product.collection===name)&&product.image_url);
    const imageURL=collectionImages.get(name)||first?.image_url||'';
    const image=imageURL?`<img src="${escapeHTML(imageURL)}" alt="" loading="lazy">`:'';
    const icon=index===0?'🎀':/snow/i.test(name)?'❄️':/bunny|rabbit|garden/i.test(name)?'🐰':/unicorn|knight/i.test(name)?'🦄':'✦';
    return `<button class="collection-tile" data-showcase-collection="${index===0?'all':escapeHTML(name)}">${image}<span class="tile-wash"></span><span class="tile-icon">${icon}</span><span class="tile-label">${escapeHTML(name)}</span></button>`;
  }).join('');
  const categoryNames=['All Product',...categories];
  categoryShowcase.innerHTML=categoryNames.map((name,index)=>{
    const value=index===0?'all':normalizeCategory(name);
    const label=index===0?name:categoryLabel(name);
    return `<button class="category-tile ${activeCategory===value?'active':''}" data-showcase-category="${escapeHTML(value)}">${escapeHTML(label)}</button>`;
  }).join('');
  collectionShowcase.querySelectorAll('[data-showcase-collection]').forEach(button=>button.addEventListener('click',()=>{
    activeCollection=button.dataset.showcaseCollection;activeCategory='all';renderFilters();renderProducts();
    grid.scrollIntoView({behavior:'smooth',block:'start'});
  }));
  categoryShowcase.querySelectorAll('[data-showcase-category]').forEach(button=>button.addEventListener('click',()=>{
    const category=button.dataset.showcaseCategory;
    if(category==='all') { activeCollection='all';activeCategory='all';renderFilters();renderProducts();grid.scrollIntoView({behavior:'smooth',block:'start'});return; }
    if(activeCollection!=='all') { activeCategory=category;renderFilters();renderProducts(); }
    else { setActiveCategory(category);document.getElementById(categoryId(category))?.scrollIntoView({behavior:'smooth',block:'start'}); }
  }));
}

function updateCategoryButtons(reveal=false) {
  filters.querySelectorAll('[data-category]').forEach(button=>button.classList.toggle('active',button.dataset.category===activeCategory));
  const showcase=document.querySelector('#category-showcase');
  showcase.querySelectorAll('[data-showcase-category]').forEach(button=>button.classList.toggle('active',button.dataset.showcaseCategory===activeCategory));
  if(reveal) {
    const activeButton=showcase.querySelector(`[data-showcase-category="${CSS.escape(activeCategory)}"]`);
    if(activeButton) {
      const containerRect=showcase.getBoundingClientRect();
      const buttonRect=activeButton.getBoundingClientRect();
      const left=showcase.scrollLeft+buttonRect.left-containerRect.left-(showcase.clientWidth-activeButton.clientWidth)/2;
      showcase.scrollTo({left:Math.max(0,left),behavior:'smooth'});
    }
  }
}
function setActiveCategory(category,reveal=true) {
  if(activeCategory===category) return;
  activeCategory=category;
  updateCategoryButtons(reveal);
}
function updateActiveCategoryFromScroll() {
  if(activeCollection!=='all') return;
  const sections=[...grid.querySelectorAll('.category-section')];
  if(!sections.length) { setActiveCategory('all',false); return; }
  const nav=document.querySelector('.shop-nav');
  const marker=(nav?.getBoundingClientRect().bottom||0)+12;
  let current='all';
  for(const section of sections) {
    if(section.getBoundingClientRect().top<=marker) current=section.dataset.category;
    else break;
  }
  setActiveCategory(current,true);
}
let scrollSpyPending=false;
function scheduleScrollSpy() {
  if(scrollSpyPending) return;
  scrollSpyPending=true;
  requestAnimationFrame(()=>{scrollSpyPending=false;updateActiveCategoryFromScroll()});
}
window.addEventListener('scroll',scheduleScrollSpy,{passive:true});
window.addEventListener('resize',scheduleScrollSpy);

function renderProducts() {
  const visible=matchingProducts();
  if(activeCollection!=='all') {
    activeHeading.hidden=false;
    activeHeading.querySelector('span').textContent=activeCollection;
    activeHeading.setAttribute('aria-label',`Showing all matching items in ${activeCollection}`);
  } else activeHeading.hidden=true;

  let photoIndex=0;
  const renderCard=p=>{
      const index=photoIndex++;
      const pic=p.image_url?`<img src="${escapeHTML(p.image_url)}" alt="${escapeHTML(p.name)}" loading="lazy">`:`<div class="photo-placeholder ${['','alt','third'][index%3]}">${['✳','G','+'][index%3]}</div>`;
      const isUnavailable=p.stock_status==='out'||p.stock_status==='unavailable';
      const preorder=p.stock_status==='preorder';
      const salePrice=Number(p.price)||0;
      const originalPrice=Number(p.compare_at_price)||0;
      const hasSale=originalPrice>salePrice;
      const priceMarkup=hasSale?`<span class="price-stack"><s class="original-price">${formatPrice(originalPrice)}</s><strong class="sale-price">${formatPrice(salePrice)}</strong></span>`:`<span class="product-price">${formatPrice(salePrice)}</span>`;
      return `<article class="product-card" data-product-id="${escapeHTML(p.id)}" data-status="${escapeHTML(p.stock_status)}" tabindex="0" role="button" aria-label="View details for ${escapeHTML(p.name)}${preorder?', available for pre-order':''}"><div class="product-photo">${pic}${isUnavailable?`<div class="status-overlay"><span>${displayStatus(p.stock_status)}</span></div>`:''}${preorder?'<span class="preorder-badge">PRE-ORDER</span>':''}</div><div class="product-meta"><h3 class="product-name">${escapeHTML(p.name)}</h3>${p.product_code?.trim()?`<p class="product-code">CODE: ${escapeHTML(p.product_code.trim())}</p>`:''}<div class="product-card-prices">${priceMarkup}</div>${p.description?.trim()?`<p class="product-description">${escapeHTML(p.description.trim())}</p>`:''}</div></article>`;
  };
  if(activeCollection!=='all') {
    const cards=visible.map(renderCard).join('');
    grid.innerHTML=`<div class="product-grid category-products collection-products">${cards}</div>`;
  } else {
    const categories=[...new Set(visible.map(p=>normalizeCategory(p.category)).filter(Boolean))];
    grid.innerHTML=categories.map(category=>{
      const cards=visible.filter(p=>normalizeCategory(p.category)===category).map(renderCard).join('');
      return `<section class="category-section" id="${categoryId(category)}" data-category="${escapeHTML(category)}"><h2 class="category-heading"><span>${escapeHTML(categoryLabel(category))}</span></h2><div class="product-grid category-products">${cards}</div></section>`;
    }).join('');
  }

  const isEmpty=!visible.length;
  emptyState.hidden=!isEmpty;
  if(isEmpty) emptyState.querySelector('h3').textContent=products.length?'No products match those filters.':'Nothing on this shelf yet.';
  if(isEmpty) emptyState.querySelector('p').textContent=products.length?'Try another name or collection.':'Check back soon for the first drop.';

  requestAnimationFrame(updateActiveCategoryFromScroll);
}

function openProductDetails(product){
  if(!product)return;
  const extraPhotos=productGalleryImages.get(String(product.id))||[];
  currentProductPhotos=[...(product.image_url?[product.image_url]:[]),...extraPhotos.map(photo=>photo.image_url)];
  currentProductPhotoIndex=0;
  renderProductGalleryPhoto(product.name);
  document.querySelector('#product-dialog-code').textContent=product.product_code?.trim()?`CODE: ${product.product_code.trim()}`:'';
  const originalPrice=Number(product.compare_at_price)||0;
  const salePrice=Number(product.price)||0;
  document.querySelector('#product-dialog-prices').innerHTML=originalPrice>salePrice?`<s>${formatPrice(originalPrice)}</s><strong>${formatPrice(salePrice)}</strong>`:`<strong>${formatPrice(salePrice)}</strong>`;
  document.querySelector('#product-dialog-name').textContent=product.name;
  const description=document.querySelector('#product-dialog-description');
  description.textContent=product.description?.trim()||'';
  description.hidden=!product.description?.trim();
  const meta=[product.category,product.collection].filter(Boolean).join(' · ');
  const metaElement=document.querySelector('#product-dialog-meta');
  metaElement.textContent=meta;metaElement.hidden=!meta;
  const statusElement=document.querySelector('#product-dialog-status');
  statusElement.textContent=product.stock_status==='available'?'':displayStatus(product.stock_status);
  statusElement.classList.toggle('preorder',product.stock_status==='preorder');
  statusElement.hidden=!statusElement.textContent;
  productDialog.showModal();
}
function renderProductGalleryPhoto(productName='Product'){
  const image=document.querySelector('#product-dialog-image');
  const photo=currentProductPhotos[currentProductPhotoIndex];
  image.innerHTML=photo?`<img src="${escapeHTML(photo)}" alt="${escapeHTML(productName)} photo ${currentProductPhotoIndex+1}">`:'<div class="photo-placeholder">✿</div>';
  const multiple=currentProductPhotos.length>1;
  const count=document.querySelector('#product-gallery-count');
  count.hidden=!multiple;count.textContent=`▧ ${currentProductPhotoIndex+1}/${currentProductPhotos.length}`;
  document.querySelector('#product-gallery-prev').hidden=!multiple;
  document.querySelector('#product-gallery-next').hidden=!multiple;
  const dots=document.querySelector('#product-gallery-dots');
  dots.innerHTML=multiple?currentProductPhotos.map((_,index)=>`<button class="product-gallery-dot ${index===currentProductPhotoIndex?'active':''}" type="button" data-gallery-index="${index}" aria-label="Show photo ${index+1} of ${currentProductPhotos.length}" aria-current="${index===currentProductPhotoIndex?'true':'false'}"></button>`).join(''):'';
}
function changeProductPhoto(direction){
  if(currentProductPhotos.length<2)return;
  currentProductPhotoIndex=(currentProductPhotoIndex+direction+currentProductPhotos.length)%currentProductPhotos.length;
  document.querySelector('#product-gallery-count').textContent=`▧ ${currentProductPhotoIndex+1}/${currentProductPhotos.length}`;
  const name=document.querySelector('#product-dialog-name').textContent;
  renderProductGalleryPhoto(name);
}
document.querySelector('#product-gallery-prev').addEventListener('click',()=>changeProductPhoto(-1));
document.querySelector('#product-gallery-next').addEventListener('click',()=>changeProductPhoto(1));
document.querySelector('#product-gallery-dots').addEventListener('click',event=>{
  const dot=event.target.closest('[data-gallery-index]');
  if(!dot)return;
  currentProductPhotoIndex=Number(dot.dataset.galleryIndex);
  renderProductGalleryPhoto(document.querySelector('#product-dialog-name').textContent);
});
document.querySelector('#product-dialog-photo').addEventListener('touchstart',event=>{photoTouchStartX=event.changedTouches[0]?.clientX??null},{passive:true});
document.querySelector('#product-dialog-photo').addEventListener('touchend',event=>{
  if(photoTouchStartX===null)return;
  const delta=event.changedTouches[0].clientX-photoTouchStartX;photoTouchStartX=null;
  if(Math.abs(delta)>45)changeProductPhoto(delta<0?1:-1);
},{passive:true});
productDialog.addEventListener('keydown',event=>{
  if(event.key==='ArrowRight')changeProductPhoto(1);
  if(event.key==='ArrowLeft')changeProductPhoto(-1);
});
grid.addEventListener('click',event=>{
  const card=event.target.closest('.product-card');
  if(card)openProductDetails(products.find(product=>String(product.id)===card.dataset.productId));
});
grid.addEventListener('keydown',event=>{
  if((event.key==='Enter'||event.key===' ')&&event.target.matches('.product-card')){
    event.preventDefault();
    openProductDetails(products.find(product=>String(product.id)===event.target.dataset.productId));
  }
});
document.querySelector('.product-dialog-close').addEventListener('click',()=>productDialog.close());
productDialog.addEventListener('click',event=>{if(event.target===productDialog)productDialog.close()});

document.querySelector('[data-show-collections]').addEventListener('click',()=>document.querySelector('#collection-showcase [data-showcase-collection="all"]')?.click());
function setSearchOpen(open){
  const controls=document.querySelector('#shop-nav-controls');
  controls.classList.toggle('search-open',open);
  searchPanel.hidden=!open;
  searchToggle.hidden=open;
  searchToggle.setAttribute('aria-expanded',String(open));
  if(open)searchInput.focus();
}
searchToggle.addEventListener('click',()=>setSearchOpen(true));
searchClose.addEventListener('click',()=>{
  searchInput.value='';searchTerm='';renderFilters();renderProducts();setSearchOpen(false);
});
searchPanel.addEventListener('submit',event=>event.preventDefault());
searchInput.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();searchClose.click()}});
searchInput.addEventListener('input',()=>{searchTerm=searchInput.value.trim().toLowerCase();renderFilters();renderProducts()});
document.title=`${config.shopName||'GOOD THINGS'} · Product Menu`;
document.querySelector('#shop-name').textContent=config.shopName||'GOOD THINGS';
document.querySelector('#tagline').textContent=config.tagline||'A little something lovely, picked just for you.';
document.querySelector('.wordmark').innerHTML=brandMarkup(config.shopName);
loadProducts();
// Stock and product edits made in Admin appear on visitor pages within 20 seconds.
if(supabase) setInterval(loadProducts,20000);
