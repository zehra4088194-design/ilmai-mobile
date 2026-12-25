import { View } from 'react-native';
import { router } from 'expo-router';
import { Button, Card, Screen, Text } from '@/components';

/** Image generation is removed from the Online mobile workflow. Existing library assets are untouched. */
export default function PhotoRoute() {
 return <Screen edges={[]}><View style={{padding:16}}><Card style={{gap:12}}>
   <Text variant="heading">Tool unavailable</Text>
   <Text muted>Image generation is not available here. Your existing images remain in your library.</Text>
   <Button title="Open library" onPress={()=>router.replace('/(app)/(tabs)/library')}/>
 </Card></View></Screen>;
}
