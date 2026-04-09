import { redirect } from 'next/navigation';

export default function HomePage() {
  redirect('/login');
  // Next.js requires a return, even if redirect is called.
  // It won't be rendered if redirect is successful.
  return null;
}
