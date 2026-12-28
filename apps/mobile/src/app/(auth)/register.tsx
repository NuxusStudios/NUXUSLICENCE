import { Redirect } from 'expo-router';
import { RegisterFlow } from '../../components/RegisterFlow';
import { useAuth } from '../../lib/auth';

export default function Register() {
  // With email codes, signing in for the first time creates the account; identity setup follows.
  const { emailCodeMode } = useAuth();
  return emailCodeMode ? <Redirect href="/sign-in" /> : <RegisterFlow />;
}
