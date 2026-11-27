import { redirect } from 'next/navigation';
import { DEFAULT_LOCALE } from '@afrolink/i18n';

export default function RootRedirectPage() {
  redirect(`/${DEFAULT_LOCALE}`);
}
