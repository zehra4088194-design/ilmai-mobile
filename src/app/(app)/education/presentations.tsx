import { FeatureGate } from '@/features/FeatureGate';
import { PresentationScreen } from '@/features/education/PresentationScreen';
function PresentationRoute() { return <PresentationScreen />; }

export default function ProtectedTool() {return <FeatureGate featureKey="presentations"><PresentationRoute /></FeatureGate>;}
