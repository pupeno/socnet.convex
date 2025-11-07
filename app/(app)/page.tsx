'use client';

import { Authenticated, Unauthenticated } from 'convex/react';
import Link from 'next/link';
import { useAuth } from '@workos-inc/authkit-nextjs/components';
import type { User } from '@workos-inc/node';

export default function Home() {
  const { user, signOut } = useAuth();

  return (
    <>
      <Authenticated>
        <Content />
      </Authenticated>
      <Unauthenticated>
        <SignInUpButtons />
      </Unauthenticated>
    </>
  );
}

function SignInUpButtons() {
  return (
    <div className="flex flex-col gap-8 w-96 mx-auto">
      <p>Log in to continue</p>
      <a href="/sign-in">
        <button className="bg-foreground text-background px-4 py-2 rounded-md">Sign in</button>
      </a>
      <a href="/sign-up">
        <button className="bg-foreground text-background px-4 py-2 rounded-md">Sign up</button>
      </a>
    </div>
  );
}

function Content() {
  return (
    <div className="flex flex-col gap-8 max-w-lg mx-auto">
      <p>Welcome!</p>
    </div>
  );
}
