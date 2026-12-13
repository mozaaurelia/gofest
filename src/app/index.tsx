import { Redirect } from 'expo-router';
import { useAuth } from '@/auth/auth-context';

export default function IndexRedirect() {
  const { isStaffOnly } = useAuth();
  return <Redirect href={isStaffOnly ? '/staff' : '/(tabs)'} />;
}
