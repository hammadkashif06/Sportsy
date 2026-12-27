import { PageFrame } from "@/components/PageFrame";

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mt-8 text-base font-semibold">{children}</h2>;
const P = ({ children }: { children: React.ReactNode }) => <p className="mt-2 text-sm leading-relaxed text-muted">{children}</p>;

export function Privacy() {
  return (
    <PageFrame title="Privacy policy" subtitle="Last updated 28 December 2026" back="/" width="max-w-2xl">
      <div className="mt-2">
        <P>Sportsy lets people find sport venues and book time slots, and lets venue owners manage their venues. This page explains what we collect and how we use it.</P>
        <H>What we collect</H>
        <P>When you sign in with Google we receive your name, email address and profile picture. If you create an account with email, we store your email and a securely hashed password. You choose a username. When you book, we store the booking details, and for guests the name and phone number you enter.</P>
        <H>How we use it</H>
        <P>We use this information to run your account, show your bookings, and let the venue you book contact you about that booking. Venue owners see the name and phone number of people who book their venue. We do not sell your information and we do not show ads.</P>
        <H>Sharing</H>
        <P>Your details are shared only with the venue you book, and with the services that run Sportsy (hosting and database providers). We share nothing else unless the law requires it.</P>
        <H>Storage and deletion</H>
        <P>Data is stored with our hosting and database providers. You can ask us to delete your account and data at any time by emailing us at the address below.</P>
        <H>Contact</H>
        <P>Questions or deletion requests: hammadkashif06@gmail.com</P>
      </div>
    </PageFrame>
  );
}
