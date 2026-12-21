'use strict';
const linkParams=new URLSearchParams(location.hash.slice(1)),itemId=linkParams.get('item')||'',token=linkParams.get('token')||'';
async function prepareReviewPhoto(file){
 if(!file)return '';
 if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG or WebP photo under 8 MB.');
 const bitmap=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=750;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,1000,750);
  const scale=Math.min(1000/bitmap.width,750/bitmap.height),w=bitmap.width*scale,h=bitmap.height*scale;
  ctx.drawImage(bitmap,(1000-w)/2,(750-h)/2,w,h);
  let data='';for(let q=.85;q>=.25;q-=.1){data=canvas.toDataURL('image/jpeg',q);if(data.length<650000)return data}
  throw Error('Photo is too large after compression. Try another photo.');
 }finally{bitmap.close()}
}
async function startReview(){
 const root=$('reviewItems'),back=$('reviewReturn');
 try{
  if(!itemId||!token)throw Error('Open the private product review link shared by GPSTORE.');
  const credentials={productId:itemId,token},data=await api('/api/review-link/open','POST',credentials),p=data.product;
  document.title='Review '+p.name+' — GPSTORE';
  back.href='product.html?item='+encodeURIComponent(p.id);back.textContent='View product';back.hidden=false;
  root.innerHTML='<article class="review-item"><div class="item-heading review-product-heading"><img src="'+esc(imageUrl(p.image))+'" alt="'+esc(p.name)+'"><div><h2>'+esc(p.name)+'</h2><p>Review this product</p></div></div><form class="review-form"><label class="review-field">Your name<input name="name" autocomplete="name" required maxlength="100"></label><fieldset><legend>Your rating</legend><div class="star-picker">'+Array.from({length:5},(_,i)=>'<label class="rating-option"><input type="radio" name="rating" value="'+(i+1)+'" required aria-label="'+(i+1)+' stars"><span class="rating-icon">'+svg('star')+'</span></label>').join('')+'</div><p class="rating-text" aria-live="polite">Select 1 to 5 stars</p></fieldset><label class="description-label">Your review<textarea name="description" required maxlength="1000" rows="4" placeholder="Tell us about your experience with this product."></textarea></label><label class="review-field">Add a photo (optional)<input name="photo" type="file" accept="image/png,image/jpeg,image/webp"></label><img class="review-preview" alt="Your review photo preview" hidden><p class="review-note">Your name, stars, review and photo will appear publicly on the product page. Do not include private information.</p><button class="submit-review" type="submit">Submit review</button><p class="form-error" role="alert" hidden></p></form></article>';
  const form=root.querySelector('form'),rating=form.elements.rating,labels=[...form.querySelectorAll('.rating-option')],err=form.querySelector('.form-error'),submit=form.querySelector('button'),preview=form.querySelector('.review-preview');let photo='',photoPending=false;
  form.onchange=async e=>{
   if(e.target.name==='rating'){labels.forEach((label,i)=>label.classList.toggle('selected',i<Number(rating.value)));form.querySelector('.rating-text').textContent=rating.value+' of 5 stars'}
   if(e.target.name==='photo'){photoPending=true;submit.disabled=true;err.hidden=true;photo='';preview.hidden=true;const file=e.target.files[0];try{photo=await prepareReviewPhoto(file);if(photo){preview.src=photo;preview.hidden=false}}catch(e){err.textContent=e.message;err.hidden=false;form.elements.photo.value=''}finally{photoPending=false;submit.disabled=false}}
  };
  form.onsubmit=async e=>{e.preventDefault();if(photoPending||!form.reportValidity())return;err.hidden=true;submit.disabled=true;submit.textContent='Submitting…';try{
   await api('/api/review-link/submit','POST',{...credentials,name:form.elements.name.value,rating:Number(rating.value),description:form.elements.description.value,image:photo});
   history.replaceState(null,'',location.pathname);root.innerHTML='<article class="review-item"><div class="submitted-label">'+svg('check')+' Review submitted successfully</div><p>Thank you for sharing your experience with '+esc(p.name)+'.</p></article>';back.textContent='View product reviews';back.href+='#reviews';
  }catch(e){err.textContent=e.message;err.hidden=false;submit.disabled=false;submit.textContent='Submit review'}};
 }catch(e){$('reviewError').textContent=e.message;$('reviewError').hidden=false;back.hidden=false}
 finally{$('reviewLoading').hidden=true}
}
startReview();
