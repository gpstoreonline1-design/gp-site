import {seoResponse} from '../server/seo.js';
export const onRequest=context=>seoResponse(context);
