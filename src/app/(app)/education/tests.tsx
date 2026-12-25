import { FeatureGate } from '@/features/FeatureGate';
import { TestStudioScreen } from '@/features/education/TestStudioScreen';
function TestStudioRoute() { return <TestStudioScreen />; }

export default function ProtectedTool() {return <FeatureGate featureKey="teacher_tests"><TestStudioRoute /></FeatureGate>;}
