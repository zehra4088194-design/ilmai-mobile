import { FeatureGate } from '@/features/FeatureGate';
import { QuizScreen } from '@/features/education/QuizScreen';
function QuizRoute() { return <QuizScreen />; }

export default function ProtectedTool() {return <FeatureGate featureKey="quiz"><QuizRoute /></FeatureGate>;}
