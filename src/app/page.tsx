import { ProtoHome } from '@/components/proto/ProtoHome';

// The intro (/welcome) is shown only inside the Android/iOS apps (see NativeBridge); on the web people go straight to the home.
export default function Home() {
  return <ProtoHome />;
}
