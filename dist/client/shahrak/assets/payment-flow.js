export function gatewayUrl(value){if(typeof value!=='string'||!/^https:\/\/gateway\.zibal\.ir\/start\/[1-9]\d*$/.test(value))throw Error('آدرس درگاه معتبر نیست.');return value;}
export async function prepareWalletPayment(api,{amount,requestId}){
 const invoice=await api('payment/wallet-topup',{amount_toman:amount,request_id:requestId});
 const payment=await api('payment/create',{invoice_id:invoice.id});
 return {...payment,payment_url:gatewayUrl(payment.payment_url)};
}
