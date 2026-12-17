import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ProtoHome } from '@/components/proto/ProtoHome';

export default async function Home() {
  if (!(await cookies()).get('gm_intro')) redirect('/welcome');
  return <ProtoHome />;
}
