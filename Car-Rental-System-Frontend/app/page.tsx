'use client';

import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import HomeClient from './home-client';

export default function HomePage() {
  return (
    <>
      <Header />
      <HomeClient />
      <Footer />
    </>
  );
}
