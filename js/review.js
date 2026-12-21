'use strict';
const itemId=new URLSearchParams(location.search).get('item')||'';
async function startReview(){
 const root=$('reviewItems'),back=$('reviewReturn');
 try{
  if(!itemId)throw Error('Open the product review link shared by GPSTORE.');
  const url='/api/product-reviews/'+encodeURIComponent(itemId),data=await api(url),p=data.product;
  document.title='Review '+p.name+' — GPSTORE';
  back.href='product.html?item='+encodeURIComponent(p.id);back.textContent='View product';back.hidden=false;
  root.innerHTML='<article class="review-item"><div class="item-heading review-product-heading"><img src="'+esc(imageUrl(p.image))+'" alt="'+esc(p.name)+'"><div><h2>'+esc(p.name)+'</h2><p>Review this product</p></div></div><form class="review-form"><label class="review-field">Your name<input name="name" autocomplete="name" required maxlength="100"></label><label class="review-field">Mobile number<input name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="16" required pattern="(?:[+]91)?[6-9][0-9]{9}" placeholder="10-digit mobile number"></label><fieldset><legend>Your rating</legend><div class="star-picker">'+Array.from({length:5},(_,i)=>'<label class="rating-option"><input type="radio" name="rating" value="'+(i+1)+'" required aria-label="'+(i+1)+' stars"><span class="rating-icon">'+svg('star')+'</span></label>').join('')+'</div><p class="rating-text" aria-live="polite">Select 1 to 5 stars</p></fieldset><label class="description-label">Your review<textarea name="description" required maxlength="1000" rows="4" placeholder="Tell us about your experience with this product."></textarea></label><p class="review-note">Your name, stars and written review will appear publicly on the product page. Your mobile number is private and visible only to GPSTORE admin. Do not include private information in your review.</p><button class="submit-review" type="submit">Submit review</button><p class="form-error" role="alert" hidden></p></form></article>';
  const form=root.querySelector('form'),rating=form.elements.rating,labels=[...form.querySelectorAll('.rating-option')],err=form.querySelector('.form-error'),submit=form.querySelector('button');
  form.onchange=e=>{if(e.target.name==='rating'){labels.forEach((label,i)=>label.classList.toggle('selected',i<Number(rating.value)));form.querySelector('.rating-text').textContent=rating.value+' of 5 stars'}};
  form.onsubmit=async e=>{e.preventDefault();if(!form.reportValidity())return;err.hidden=true;submit.disabled=true;submit.textContent='Submitting…';try{await api(url,'POST',{...Object.fromEntries(new FormData(form)),rating:Number(rating.value)});root.innerHTML='<article class="review-item"><div class="submitted-label">'+svg('check')+' Review submitted successfully</div><p>Thank you for sharing your experience with '+esc(p.name)+'.</p></article>';back.textContent='View product reviews';back.href+='#reviews'}catch(e){err.textContent=e.message;err.hidden=false;submit.disabled=false;submit.textContent='Submit review'}};
 }catch(e){$('reviewError').textContent=e.message;$('reviewError').hidden=false;back.hidden=false}
 finally{$('reviewLoading').hidden=true}
}
startReview();
