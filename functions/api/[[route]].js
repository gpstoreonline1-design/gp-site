import {handle} from '../../server/api.js';
export async function onRequest({request,env}) {return handle(request,env)}
