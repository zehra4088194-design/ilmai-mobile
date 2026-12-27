import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, ErrorBanner, Screen, Text } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { meApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

/** Deep-linked tool routes enforce the same server feature policy as the visible menu. */
export function FeatureGate({ featureKey, children }: {featureKey:string;children:ReactNode}) {
  const {me,session}=useAuth();
  return <ScopedGate key={(session?.user.id??'')+':'+(me?.plan??'')+':'+(me?.isAdmin??false)} featureKey={featureKey}>{children}</ScopedGate>;
}
function ScopedGate({featureKey,children}:{featureKey:string;children:ReactNode}) {
  const {me,session}=useAuth(),{colors}=useTheme();
  const policy=useAsync(()=>meApi.features());
  useRefreshOnFocus(policy.reload);
  const state=policy.data?.find(f=>f.key===featureKey)?.state;
  if(!policy.error&&state==='active'&&me&&session)return <>{children}</>;
  return <Screen edges={[]}><View style={{padding:16,gap:12}}>
    <Card style={{gap:10}}>
      {policy.loading?<ActivityIndicator color={colors.primary}/>:policy.error?<ErrorBanner message={policy.error} onRetry={policy.reload}/>:<>
        <Text variant="heading">{state==='locked_plan'?'Available on another plan':'Tool unavailable'}</Text>
        <Text muted>{state==='locked_plan'?'Compare available membership plans to access this tool.':'This tool is not enabled for your account right now.'}</Text>
        {state==='locked_plan'?<Button title="Compare plans" onPress={()=>router.push('/plans')}/>:null}
        <Button title="Back to account" variant="outline" onPress={()=>router.replace('/(app)/(tabs)/account')}/>
      </>}
    </Card>
  </View></Screen>;
}
