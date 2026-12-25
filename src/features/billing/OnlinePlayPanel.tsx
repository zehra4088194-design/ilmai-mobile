import { useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { Button, Card, ErrorBanner, Text } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { onlinePlayBilling, onlinePlayEnabled, type VerifiedPurchase } from '@/services/onlinePlayBilling';
import { fmtNum } from '@/utils/format';

export { onlinePlayEnabled };
const cancelled=(err:unknown)=>!!err && typeof err==='object' && 'userCancelled' in err && err.userCancelled===true;

export function OnlinePlayPanel({ userId, onRefresh, accountTier }: {userId:string;onRefresh:()=>Promise<void>;accountTier:string|undefined}) {
  const [busy,setBusy]=useState(false),[note,setNote]=useState<string|null>(null),[failure,setFailure]=useState<string|null>(null);
  const store=useAsync(()=>onlinePlayBilling.list(userId),userId+':'+(accountTier??''));
  useRefreshOnFocus(store.reload);
  const doAction=async(action:'restore'|'refresh'|'buy',item?:VerifiedPurchase)=>{
    setBusy(true);setNote(null);setFailure(null);
    try {
      const status=action==='restore'?await onlinePlayBilling.restore(userId):action==='buy'&&item?await onlinePlayBilling.buy(userId,item):await onlinePlayBilling.reconcile(userId);
      setNote(!status.available?'Membership verification is temporarily unavailable. Your existing balance is unchanged.':status.pending?'Waiting for server confirmation. Your balance updates only after verification; check again shortly.':'Verified account status refreshed.');
    }catch(error){
      if(cancelled(error))setNote('Purchase cancelled. No changes to your credits.');
      else setFailure(error instanceof Error?error.message:'Membership request failed. If you completed payment, refresh before attempting again.');
    }finally{await onRefresh();await store.reload();setBusy(false);}
  };
  const confirm=(item:VerifiedPurchase)=>Alert.alert('Confirm Google Play membership',`${item.plan.displayName} · ${item.formattedPrice} / ${item.plan.cycle==='annual'?'year':'month'}. Renews automatically until cancelled in Google Play.`,[
    {text:'Cancel',style:'cancel'},{text:'Continue',onPress:()=>void doAction('buy',item)},
  ]);
  const locked=busy||store.loading||!!store.error;
  const available=store.data?.catalog.available===true&&!store.error;
  return <Card style={{gap:12}}>
    <Text variant="heading">Google Play membership</Text>
    <Text muted>One account and credit wallet across Ilm AI Online and Study. Payment and renewal are handled by Google Play; credits appear after server verification.</Text>
    {store.loading?<Text muted>Checking eligible store plans…</Text>:null}
    {store.error?<ErrorBanner message={store.error} onRetry={store.reload}/>:null}
    {!store.loading&&!store.error&&!available?<Text muted>Google Play membership is not available yet. No payment will be started.</Text>:null}
    {available&&!store.loading&&accountTier==='free'&&!store.data?.purchases.length?<Text muted>No eligible verified Play price is currently available for your account.</Text>:null}
    {available&&accountTier==='free'?(store.data?.purchases??[]).map(item=><Card key={item.plan.id} style={{gap:6}}>
      <Text variant="label">{item.plan.displayName}</Text>
      <Text variant="title">{item.formattedPrice}<Text muted> / {item.plan.cycle==='annual'?'year':'month'}</Text></Text>
      <Text muted>{fmtNum(item.plan.credits)} credits per billing period</Text>
      <Button title="Continue with Google Play" disabled={locked} onPress={()=>confirm(item)}/>
    </Card>):null}
    {available?<Button title="Restore Google Play purchases" variant="outline" disabled={locked} onPress={()=>void doAction('restore')}/>:null}
    <Button title="Refresh membership" variant="outline" disabled={busy} onPress={()=>void doAction('refresh')}/>
    <Button title="Manage Google Play subscriptions" variant="outline" disabled={busy} onPress={()=>{void Linking.openURL('https://play.google.com/store/account/subscriptions?package=online.ilmai.app').catch(()=>setFailure('Open Google Play, then Payments & subscriptions.'));}}/>
    {note?<Text variant="caption">{note}</Text>:null}
    {failure?<ErrorBanner message={failure}/>:null}
  </Card>;
}
