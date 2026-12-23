import { Redirect } from 'expo-router';
import { useData } from '../store/data';

/** Primeira vez: vai para as 3 perguntas. Depois: direto para o Início. */
export default function Index() {
  const { data } = useData();
  return <Redirect href={data ? '/(tabs)' : '/onboarding'} />;
}
