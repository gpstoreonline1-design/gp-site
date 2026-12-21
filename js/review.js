'use strict';
const reviewParams=new URLSearchParams(location.hash.slice(1));
const credentials={orderId:reviewParams.get('order')||'',token:reviewParams.get('token')||''};
let reviewState=null;
const stars=n=>Array.from({length:5},(_,i)=>'<span class="rating-icon'+(i<n?' filled':'')+'">'+svg('star')+'</span>').join('');
function updateProgress(){
 const total=reviewState.items.length,done=reviewState.items.filter(i=>i.review).length,p=$('reviewProgress');
 p.hidden=false;
 p.textContent=done===total?'Thank you for your feedback.':done+' of '+total+' items reviewed';
 p.classList.toggle('complete',done===total);$('reviewReturn').hidden=done!==total;
}
function itemCard(item){
 const card=document.createElement('article');card.className='review-item';card.dataset.line=String(item.lineIndex);
 const heading='<div class="item-heading"><h2>'+esc(item.name)+'</h2><p>'+esc([item.option,'Quantity: '+item.qty].filter(Boolean).join(' · '))+'</p></div>';
 if(item.review){
  card.innerHTML=heading+'<div class="saved-review"><div class="star-row" role="img" aria-label="'+item.review.rating+' out of 5 stars">'+stars(item.review.rating)+'</div><p class="review-description">'+esc(item.review.description)+'</p><p class="submitted-label">'+svg('check')+' Review submitted</p></div>';
  return card;
 }
 card.innerHTML=heading+'<form class="review-form"><fieldset><legend>Your rating</legend><div class="star-picker">'+Array.from({length:5},(_,i)=>{const n=i+1;return '<label class="rating-option"><input type="radio" name="rating" value="'+n+'" required aria-label="'+n+' '+(n===1?'star':'stars')+'"><span class="rating-icon">'+svg('star')+'</span></label>'}).join('')+'</div><p class="rating-text" aria-live="polite">Select 1 to 5 stars</p></fieldset><label class="description-label">Your review<textarea name="description" required maxlength="1000" rows="4" placeholder="Tell us about your experience with this item."></textarea></label><p class="review-note">Your rating and feedback are shared privately with GPSTORE.</p><button class="submit-review" type="submit">Submit review</button><p class="form-error" role="alert" hidden></p></form>';
 const form=card.querySelector('form'),rating=form.elements.namedItem('rating'),error=card.querySelector('.form-error'),labels=[...card.querySelectorAll('.rating-option')];
 form.addEventListener('change',e=>{if(e.target.name!=='rating')return;const selected=Number(rating.value);labels.forEach((label,i)=>label.classList.toggle('selected',i<selected));card.querySelector('.rating-text').textContent=selected+' of 5 stars'});
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!form.reportValidity())return;
  const ratingValue=Number(rating.value),description=form.elements.namedItem('description').value.trim(),submit=form.querySelector('button');error.hidden=true;
  if(!Number.isInteger(ratingValue)||ratingValue<1||ratingValue>5||!description){error.textContent='Select a rating and write a review.';error.hidden=false;return}
  submit.disabled=true;submit.textContent='Submitting…';
  try{
   const response=await api('/api/reviews/submit','POST',{...credentials,lineIndex:item.lineIndex,rating:ratingValue,description});
   for(const incoming of response.items){if(incoming.review){const current=reviewState.items.find(i=>i.lineIndex===incoming.lineIndex);if(current)current.review=incoming.review}}
   const saved=reviewState.items.find(i=>i.lineIndex===item.lineIndex);
   if(!saved?.review)throw Error('Review could not be confirmed. Please try again.');
   // Refresh only completed cards, preserving draft reviews for other items.
   for(const currentCard of [...$('reviewItems').children]){const reviewed=reviewState.items.find(i=>String(i.lineIndex)===currentCard.dataset.line);if(reviewed?.review&&currentCard.querySelector('form'))currentCard.replaceWith(itemCard(reviewed))}
   updateProgress();
  }catch(e){error.textContent=e.message;error.hidden=false;submit.disabled=false;submit.textContent='Submit review'}
 });
 return card;
}
async function startReview(){
 try{
  if(!credentials.orderId||!credentials.token)throw Error('Open the private review link sent by GPSTORE after your delivery.');
  reviewState=await api('/api/reviews/open','POST',credentials);
  $('reviewReference').textContent='Order '+reviewState.reference;$('reviewReference').hidden=false;
  $('reviewItems').replaceChildren(...reviewState.items.map(itemCard));updateProgress();
 }catch(error){$('reviewError').textContent=error.message;$('reviewError').hidden=false;$('reviewReturn').hidden=false}
 finally{$('reviewLoading').hidden=true}
}
startReview();
