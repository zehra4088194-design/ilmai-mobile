import { FeatureGate } from '@/features/FeatureGate';
import { WebsiteBuilderScreen } from '@/features/education/WebsiteBuilderScreen';
function WebsiteBuilderRoute() { return <WebsiteBuilderScreen />; }

export default function ProtectedTool() {return <FeatureGate featureKey="text_chat"><WebsiteBuilderRoute /></FeatureGate>;}
