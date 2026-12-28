import { RegisterFlow } from '../components/RegisterFlow';

/** First sign-in with an email code: link the account to the resident's record. */
export default function Setup() {
  return <RegisterFlow linking />;
}
