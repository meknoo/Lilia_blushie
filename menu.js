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
const cartDialog=document.querySelector('#cart-dialog');
const cartItemsElement=document.querySelector('#cart-items');
const cartCheckoutForm=document.querySelector('#cart-checkout-form');
const cartCountElement=document.querySelector('#cart-count');
const checkoutLanguageSelect=document.querySelector('#checkout-language');
const DELIVERY_FEE=2.00;
const FREE_DELIVERY_THRESHOLD=60.00;
function deliveryFeeFor(subtotal){
  return Math.round(subtotal*100)>=FREE_DELIVERY_THRESHOLD*100?0:DELIVERY_FEE;
}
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
let currentProductId=null;
let cart=readSavedCart();

const demoProducts = [
  {id:'sample-1',name:'Your first product',category:'Blush',collection:'Snow Ballet',description:'Add your product details in the admin page.',price:14.00,image_url:'',stock_status:'available'},
  {id:'sample-2',name:'Snow Ballet Eyeshadow',category:'Eyeshadow',collection:'Snow Ballet',description:'',price:15.00,compare_at_price:35.00,image_url:'',stock_status:'available'},
  {id:'sample-3',name:'A lovely little extra',category:'Powder',collection:'Bunny Garden',description:'Use the admin page to add your own items.',price:9.00,image_url:'',stock_status:'available'},
  {id:'sample-4',name:'The special one',category:'Eyebrow',collection:'Unicorn',description:'The sample names and prices are just examples.',price:22.00,image_url:'',stock_status:'unavailable'}
];

function escapeHTML(value='') { return String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); }
const checkoutCopy={
  en:{freeDeliveryNotice:'Free delivery on orders of $60 or more.',checkout:'Checkout',itemsSubtotal:'Items subtotal',deliveryFee:'Delivery fee',estimatedTotal:'Total',confirmAvailability:'We’ll confirm item availability before you send the ABA payment.',name:'Name',phone:'Phone Number',address:'Address',province:'City/Province',selectProvince:'-- Select City/Province --',loveNote:'Love Note (Optional)',delivery:'Delivery',vet:'VET (វិរៈប៊ុនថាំ)',metfone:'Metfone Express',deliveryDisclaimer:'Delivery times are estimates and depend on the courier’s processing. Thank you for understanding.',additionalNote:'Additional Note (Optional)',paymentMethod:'Payment method',aba:'ABA KHQR transfer',abaHint:'Send your order first. Pay after the shop confirms availability and the delivery total. The shop will verify payment manually.',telegramIntro:'Continuing opens Telegram with your order details. Review the message and tap Send to place your order.',placeOrder:'Place order in Telegram',continueShopping:'Continue shopping',namePlaceholder:'Name for delivery',phonePlaceholder:'Phone number',addressPlaceholder:'Street, neighborhood, landmark, or VET branch',loveNotePlaceholder:'Write your message here',additionalNotePlaceholder:'',chooseDelivery:'Choose a delivery option to see its estimated arrival and delivery details.',vetGuidance:'VET delivery takes about 1–3 days. You’ll need to collect the parcel from your chosen VET branch. Please include the branch name in your location.',metfoneGuidance:'Metfone Express delivers to your home in about 1–2 days.'},
  km:{freeDeliveryNotice:'ដឹកជញ្ជូនឥតគិតថ្លៃសម្រាប់ការបញ្ជាទិញចាប់ពី $60 ឡើងទៅ។',checkout:'ការបញ្ជាទិញ',itemsSubtotal:'តម្លៃសរុបទំនិញ',deliveryFee:'ថ្លៃដឹកជញ្ជូន',estimatedTotal:'តម្លៃសរុប',confirmAvailability:'ហាងនឹងបញ្ជាក់ថាមានទំនិញ មុនពេលអ្នកបង់ប្រាក់តាម ABA។',name:'ឈ្មោះ',phone:'លេខទូរស័ព្ទ',address:'អាសយដ្ឋាន',province:'រាជធានី/ខេត្ត',selectProvince:'-- ជ្រើសរើសរាជធានី/ខេត្ត --',loveNote:'សារជូនពរ (មិនបាច់បំពេញ)',delivery:'ការដឹកជញ្ជូន',vet:'VET (វិរៈប៊ុនថាំ)',metfone:'Metfone Express',deliveryDisclaimer:'រយៈពេលដឹកជញ្ជូនអាចលឿន ឬយឺត អាស្រ័យលើដំណើរការរបស់ក្រុមហ៊ុនដឹកជញ្ជូន។ សូមអរគុណចំពោះការយោគយល់។',additionalNote:'កំណត់ចំណាំបន្ថែម (មិនបាច់បំពេញ)',paymentMethod:'វិធីបង់ប្រាក់',aba:'ផ្ទេរតាម ABA KHQR',abaHint:'សូមផ្ញើការបញ្ជាទិញជាមុន។ បង់ប្រាក់បន្ទាប់ពីហាងបញ្ជាក់ថាមានទំនិញ និងថ្លៃដឹកជញ្ជូន។ ហាងនឹងផ្ទៀងផ្ទាត់ការបង់ប្រាក់ដោយដៃ។',telegramIntro:'ចុចបន្តដើម្បីបើក Telegram ជាមួយព័ត៌មានការបញ្ជាទិញ។ សូមពិនិត្យសារ រួចចុច Send ដើម្បីផ្ញើការបញ្ជាទិញ។',placeOrder:'បញ្ជាទិញតាម Telegram',continueShopping:'បន្តទិញទំនិញ',namePlaceholder:'ឈ្មោះសម្រាប់ការដឹកជញ្ជូន',phonePlaceholder:'លេខទូរស័ព្ទ',addressPlaceholder:'ផ្លូវ សង្កាត់/ខណ្ឌ ទីតាំងសម្គាល់ ឬសាខា VET',loveNotePlaceholder:'សរសេរសាររបស់អ្នកនៅទីនេះ',additionalNotePlaceholder:'',chooseDelivery:'ជ្រើសរើសវិធីដឹកជញ្ជូន ដើម្បីមើលពេលវេលា និងព័ត៌មានដឹកជញ្ជូន។',vetGuidance:'VET ចំណាយពេលប្រហែល ១–៣ ថ្ងៃ។ អ្នកត្រូវទៅយកទំនិញនៅសាខា VET ដែលអ្នកជ្រើសរើស។ សូមបញ្ចូលឈ្មោះសាខានៅក្នុងទីតាំង។',metfoneGuidance:'Metfone Express ដឹកជញ្ជូនដល់ផ្ទះក្នុងរយៈពេលប្រហែល ១–២ ថ្ងៃ។'}
};
function updateCheckoutLanguage(language=checkoutLanguageSelect.value){
  const copy=checkoutCopy[language]||checkoutCopy.en;
  document.documentElement.lang=language;
  document.querySelectorAll('[data-i18n]').forEach(element=>{const value=copy[element.dataset.i18n];if(value)element.textContent=value});
  document.querySelectorAll('[data-i18n-placeholder]').forEach(element=>{const value=copy[element.dataset.i18nPlaceholder];if(value)element.placeholder=value});
  document.querySelector('#delivery-guidance').textContent=selectedDeliveryCopy(copy);
  document.querySelector('[name="customer_address"]').placeholder=locationPlaceholderCopy(copy);
  document.querySelector('#payment-hint').textContent=checkoutCheckoutPaymentHint(copy);
}
function selectedDeliveryCopy(copy=checkoutCopy[checkoutLanguageSelect.value]||checkoutCopy.en){
  const method=cartCheckoutForm.querySelector('[name="delivery_method"]:checked')?.value||'';
  return method.startsWith('VET')?copy.vetGuidance:method?copy.metfoneGuidance:copy.chooseDelivery;
}
function locationPlaceholderCopy(copy=checkoutCopy[checkoutLanguageSelect.value]||checkoutCopy.en){
  const method=cartCheckoutForm.querySelector('[name="delivery_method"]:checked')?.value||'';
  if(method.startsWith('VET'))return checkoutLanguageSelect.value==='km'?'សង្កាត់/ខណ្ឌ និងសាខា VET ដែលអ្នកចង់ទៅយក':'Street, neighborhood, landmark, and preferred VET branch';
  if(method)return checkoutLanguageSelect.value==='km'?'ផ្លូវ សង្កាត់/ខណ្ឌ ឬទីតាំងសម្គាល់សម្រាប់ដឹកជញ្ជូនដល់ផ្ទះ':'Street, neighborhood, and landmark for home delivery';
  return copy.addressPlaceholder;
}
function checkoutCheckoutPaymentHint(copy=checkoutCopy[checkoutLanguageSelect.value]||checkoutCopy.en){
  return copy.abaHint;
}
function readSavedCart(){
  try{
    const saved=JSON.parse(localStorage.getItem('lilia-blushie-cart')||'{}');
    return Object.fromEntries(Object.entries(saved).filter(([id,quantity])=>id&&Number.isInteger(Number(quantity))&&Number(quantity)>0).map(([id,quantity])=>[id,Math.min(99,Number(quantity))]));
  }catch{return {}}
}
function saveCart(){
  try{localStorage.setItem('lilia-blushie-cart',JSON.stringify(cart))}catch{}
  renderCart();
}
function cartProducts(){
  return Object.entries(cart).map(([id,quantity])=>({product:products.find(item=>String(item.id)===id),id,quantity})).filter(item=>item.product);
}
function renderCart(){
  const entries=cartProducts();
  cartCountElement.textContent=String(entries.reduce((total,item)=>total+item.quantity,0));
  document.querySelector('#cart-empty').hidden=entries.length>0;
  document.querySelector('#checkout-error').hidden=true;
  cartItemsElement.innerHTML=entries.map(({product,id,quantity})=>{
    const isPreorder=product.stock_status==='preorder';
    const image=product.image_url?`<img src="${escapeHTML(product.image_url)}" alt="">`:'<span class="cart-thumb-placeholder">✿</span>';
    return `<article class="cart-item"><div class="cart-thumb">${image}</div><div class="cart-item-info"><strong>${escapeHTML(product.name)}</strong><span>${isPreorder?'Pre-order · ':''}${formatPrice(product.price)} each</span>${!isOrderable(product)?'<em>' + (product.stock_status==='restocking'?'Restocking Soon':'This item is now out of stock.') + '</em>':''}</div><div class="cart-quantity" aria-label="Quantity for ${escapeHTML(product.name)}"><button type="button" data-cart-action="decrease" data-product-id="${escapeHTML(id)}" aria-label="Decrease quantity">−</button><span>${quantity}</span><button type="button" data-cart-action="increase" data-product-id="${escapeHTML(id)}" aria-label="Increase quantity" ${!isOrderable(product)?'disabled':''}>+</button><button class="cart-remove" type="button" data-cart-action="remove" data-product-id="${escapeHTML(id)}" aria-label="Remove ${escapeHTML(product.name)}">×</button></div></article>`;
  }).join('');
  const total=entries.reduce((sum,{product,quantity})=>sum+(Number(product.price)||0)*quantity,0);
  document.querySelector('#cart-subtotal').textContent=formatPrice(total);
  const deliveryFee=deliveryFeeFor(total);
  document.querySelector('#cart-delivery-fee').textContent=formatPrice(deliveryFee);
  document.querySelector('#cart-total').textContent=formatPrice(total+deliveryFee);
}
function addToCart(product){
  if(!product||!isOrderable(product))return;
  const id=String(product.id);
  cart[id]=Math.min(99,(Number(cart[id])||0)+1);
  saveCart();
}
let bagFeedbackTimer;
function showBagFeedback(productName){
  const feedback=document.querySelector('#bag-feedback');
  clearTimeout(bagFeedbackTimer);
  feedback.textContent=productName+' added to bag.';
  feedback.classList.add('visible');
  bagFeedbackTimer=setTimeout(()=>{
    feedback.classList.remove('visible');
    feedback.textContent='';
  },2800);
}
function formatPrice(value) {
  try { return new Intl.NumberFormat(undefined,{style:'currency',currency:config.currency||'USD'}).format(Number(value)||0); }
  catch { return `${config.currency||'$'} ${Number(value||0).toFixed(2)}`; }
}
function isOrderable(product) { return !!product && ['available','preorder'].includes(product.stock_status); }
function displayStatus(status) { return status === 'restocking' ? 'Restocking Soon' : status === 'out' ? 'Out of stock' : status === 'preorder' ? 'Available for pre-order — place your order now.' : 'Unavailable'; }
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
    renderFilters(); renderProducts(); renderCart(); return;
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
    products=[]; renderFilters(); renderProducts(); renderCart(); return;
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
  renderFilters(); renderProducts(); renderCart();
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
      const isUnavailable=!isOrderable(p);
      const preorder=p.stock_status==='preorder';
      const salePrice=Number(p.price)||0;
      const originalPrice=Number(p.compare_at_price)||0;
      const hasSale=originalPrice>salePrice;
      const priceMarkup=hasSale?`<span class="price-stack"><s class="original-price">${formatPrice(originalPrice)}</s><strong class="sale-price">${formatPrice(salePrice)}</strong></span>`:`<span class="product-price">${formatPrice(salePrice)}</span>`;
      return `<article class="product-card" data-product-id="${escapeHTML(p.id)}" data-status="${escapeHTML(p.stock_status)}" tabindex="0" role="button" aria-label="View details for ${escapeHTML(p.name)}${preorder?', available for pre-order':''}"><div class="product-photo">${pic}${p.stock_status==='restocking'?'<span class="preorder-badge">RESTOCKING SOON</span>':isUnavailable?`<div class="status-overlay"><span>${displayStatus(p.stock_status)}</span></div>`:''}${preorder?'<span class="preorder-badge">PRE-ORDER</span>':''}</div><div class="product-meta"><h3 class="product-name">${escapeHTML(p.name)}</h3>${p.product_code?.trim()?`<p class="product-code">CODE: ${escapeHTML(p.product_code.trim())}</p>`:''}<div class="product-card-prices">${priceMarkup}</div>${p.description?.trim()?`<p class="product-description">${escapeHTML(p.description.trim())}</p>`:''}</div></article>`;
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
  currentProductId=String(product.id);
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
  statusElement.classList.toggle('restocking',product.stock_status==='restocking');
  statusElement.hidden=!statusElement.textContent;
  const addButton=document.querySelector('#product-dialog-add');
  const canOrder=isOrderable(product);
  addButton.disabled=!canOrder;
  addButton.textContent=canOrder?(product.stock_status==='preorder'?'Add pre-order to bag':'Add to bag'):(product.stock_status==='restocking'?'Restocking Soon':'Out of stock');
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
document.querySelector('#product-dialog-add').addEventListener('click',()=>{
  const product=products.find(item=>String(item.id)===currentProductId);
  if(!product||!isOrderable(product))return;
  addToCart(product);
  productDialog.close();
  showBagFeedback(product.name);
});
document.querySelector('#cart-toggle').addEventListener('click',()=>{renderCart();cartDialog.showModal()});
document.querySelector('#cart-close').addEventListener('click',()=>cartDialog.close());
document.querySelector('#continue-shopping').addEventListener('click',()=>cartDialog.close());
cartDialog.addEventListener('click',event=>{if(event.target===cartDialog)cartDialog.close()});
cartItemsElement.addEventListener('click',event=>{
  const button=event.target.closest('[data-cart-action]');
  if(!button)return;
  const id=button.dataset.productId;
  const action=button.dataset.cartAction;
  if(action==='remove')delete cart[id];
  if(action==='decrease'){
    cart[id]=Number(cart[id])-1;
    if(cart[id]<=0)delete cart[id];
  }
  if(action==='increase'){
    const product=products.find(item=>String(item.id)===id);
    if(product&&isOrderable(product))cart[id]=Math.min(99,(Number(cart[id])||0)+1);
  }
  saveCart();
});
cartCheckoutForm.querySelectorAll('[name="delivery_method"]').forEach(option=>option.addEventListener('change',()=>updateCheckoutLanguage()));
checkoutLanguageSelect.addEventListener('change',()=>{
  try{localStorage.setItem('lilia-blushie-checkout-language',checkoutLanguageSelect.value)}catch{}
  updateCheckoutLanguage();
});
try{
  const savedLanguage=localStorage.getItem('lilia-blushie-checkout-language');
  if(savedLanguage&&Object.hasOwn(checkoutCopy,savedLanguage))checkoutLanguageSelect.value=savedLanguage;
}catch{}
updateCheckoutLanguage();
cartCheckoutForm.addEventListener('submit',event=>{
  event.preventDefault();
  const entries=cartProducts();
  if(!entries.length){cartDialog.close();return}
  if(!hasConnection){
    cartDialog.close();
    showNotice('Ordering is unavailable in preview mode. Connect the live product catalog first.',true);
    return;
  }
  const unavailable=entries.filter(({product})=>!isOrderable(product));
  if(unavailable.length){
    renderCart();
    const error=document.querySelector('#checkout-error');
    error.textContent='Please remove unavailable or restocking items before continuing.';
    error.hidden=false;
    return;
  }
  const fields=new FormData(cartCheckoutForm);
  const isABA=fields.get('payment_method')==='aba';
  const customerName=String(fields.get('customer_name')||'').trim();
  const customerPhone=String(fields.get('customer_phone')||'').trim();
  const deliveryAddress=String(fields.get('customer_address')||'').trim();
  const deliveryProvince=String(fields.get('customer_province')||'').trim();
  const deliveryMethod=String(fields.get('delivery_method')||'').trim();
  const loveNote=String(fields.get('love_note')||'').trim();
  const orderNote=String(fields.get('order_note')||'').trim();
  const total=entries.reduce((sum,{product,quantity})=>sum+(Number(product.price)||0)*quantity,0);
  const deliveryFee=deliveryFeeFor(total);
  const estimatedTotal=total+deliveryFee;
  const isKhmer=checkoutLanguageSelect.value==='km';
  const orderCopy=isKhmer
    ?{hello:`សួស្តី ${config.shopName||'Lilia Blushie'}! ខ្ញុំចង់ធ្វើការបញ្ជាទិញ៖`,paymentABA:'ABA KHQR',name:'ឈ្មោះ',phone:'លេខទូរស័ព្ទ',address:'អាសយដ្ឋាន',province:'រាជធានី/ខេត្ត',delivery:'ការដឹកជញ្ជូន',loveNote:'សារជូនពរ',additionalNote:'កំណត់ចំណាំបន្ថែម',items:'ទំនិញ៖',preorder:'កុម្ម៉ង់ទុក',itemTotal:'តម្លៃសរុបទំនិញ',deliveryFee:'ថ្លៃដឹកជញ្ជូន',estimatedTotal:'តម្លៃសរុប',paymentProof:'ខ្ញុំនឹងផ្ញើភស្តុតាងបង់ប្រាក់នៅទីនេះបន្ទាប់ពីបង់រួច។',confirm:'សូមបញ្ជាក់ថាមានទំនិញ មុនពេលខ្ញុំបង់ប្រាក់។'}
    :{hello:`Hello ${config.shopName||'Lilia Blushie'}! I’d like to place an order:`,paymentABA:'ABA KHQR',name:'Name',phone:'Phone',address:'Address',province:'City/Province',delivery:'Delivery',loveNote:'Love Note',additionalNote:'Additional note',items:'Items:',preorder:'PRE-ORDER',itemTotal:'Item subtotal',deliveryFee:'Delivery fee',estimatedTotal:'Total',paymentProof:'I will send payment confirmation here after paying.',confirm:'Please confirm availability before I pay.'};
  const lines=entries.map(({product,quantity})=>`• ${product.name}${product.stock_status==='preorder'?` [${orderCopy.preorder}]`:''} × ${quantity} — ${formatPrice((Number(product.price)||0)*quantity)}`);
  const message=[
    orderCopy.hello,
    '',
    `${isKhmer?'ការបង់ប្រាក់':'Payment'}: ${isABA?orderCopy.paymentABA:orderCopy.paymentCOD}`,
    '',
    `${orderCopy.name}: ${customerName}`,
    `${orderCopy.phone}: ${customerPhone}`,
    `${orderCopy.address}: ${deliveryAddress}`,
    `${orderCopy.province}: ${deliveryProvince}`,
    `${orderCopy.delivery}: ${deliveryMethod}`,
    ...(loveNote?[`${orderCopy.loveNote}: ${loveNote}`]:[]),
    ...(orderNote?[`${orderCopy.additionalNote}: ${orderNote}`]:[]),
    '',
    orderCopy.items,
    ...lines,
    `${orderCopy.itemTotal}: ${formatPrice(total)}`,
    `${orderCopy.deliveryFee}: ${formatPrice(deliveryFee)}`,
    `${orderCopy.estimatedTotal}: ${formatPrice(estimatedTotal)}`,
    '',
    ...(isABA?[orderCopy.paymentProof]:[]),
    orderCopy.confirm
  ].join('\n');
  if(message.length>3500){
    const error=document.querySelector('#checkout-error');
    error.textContent='This order message is too long for Telegram. Please place two smaller orders.';
    error.hidden=false;
    return;
  }
  const username=String(config.telegramUsername||'').replace(/^@/,'').trim();
  if(!username){
    const error=document.querySelector('#checkout-error');
    error.textContent='The shop Telegram contact is not configured yet.';
    error.hidden=false;
    return;
  }
  const encodedUsername=encodeURIComponent(username);
  const encodedMessage=encodeURIComponent(message);
  window.location.assign(`tg://resolve?domain=${encodedUsername}&text=${encodedMessage}`);
  window.setTimeout(()=>{
    if(!document.hidden)window.location.assign(`https://t.me/${encodedUsername}?text=${encodedMessage}`);
  },1200);
});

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
