import { useEffect, useState } from 'react';
import {
  PawPrint, Stethoscope, MessageCircle, HeartPulse, MapPin,
  FileText, ShieldAlert, ShieldCheck, Target, Eye, Heart,
  Leaf, Lightbulb, ArrowRight, Menu, X, ClipboardList,
  Droplets, Dumbbell, Brush, Apple, House, CalendarDays,
  ChevronRight, UserRound, LockKeyhole, Search,
  BookOpen, CheckCircle2
} from 'lucide-react';
import { petTips, petFacts, learningSources } from '../data/publicContent';
import '../styles/public-marketing.css';

// Verified Pexels photograph pages and free-use license are listed in the README.
// CDN URLs follow Pexels' documented image URL pattern. Images are not AI-generated.
const photos = {
  homeHero: 'https://images.pexels.com/photos/28852102/pexels-photo-28852102.jpeg?auto=compress&cs=tinysrgb&w=1050',
  homeFamily: 'https://images.pexels.com/photos/14770947/pexels-photo-14770947.jpeg?auto=compress&cs=tinysrgb&w=1050',
  homeSigns: 'https://images.pexels.com/photos/6235105/pexels-photo-6235105.jpeg?auto=compress&cs=tinysrgb&w=1050',
  aboutHero: 'https://images.pexels.com/photos/6235124/pexels-photo-6235124.jpeg?auto=compress&cs=tinysrgb&w=1050',
  aboutWho: 'https://images.pexels.com/photos/8413797/pexels-photo-8413797.jpeg?auto=compress&cs=tinysrgb&w=1050',
  aboutOrigin: 'https://images.pexels.com/photos/6816859/pexels-photo-6816859.jpeg?auto=compress&cs=tinysrgb&w=1050',
  servicesHero: 'https://images.pexels.com/photos/7469216/pexels-photo-7469216.jpeg?auto=compress&cs=tinysrgb&w=1050',
  svcSymptoms: 'https://images.pexels.com/photos/6235231/pexels-photo-6235231.jpeg?auto=compress&cs=tinysrgb&w=1050',
  svcAssistant: 'https://images.pexels.com/photos/35062391/pexels-photo-35062391.jpeg?auto=compress&cs=tinysrgb&w=1050',
  svcPets: 'https://images.pexels.com/photos/35711491/pexels-photo-35711491.jpeg?auto=compress&cs=tinysrgb&w=1050',
  svcReports: 'https://images.pexels.com/photos/6235664/pexels-photo-6235664.jpeg?auto=compress&cs=tinysrgb&w=1050',
  svcClinics: 'https://images.pexels.com/photos/6235226/pexels-photo-6235226.jpeg?auto=compress&cs=tinysrgb&w=1050',
  svcSafety: 'https://images.pexels.com/photos/8434635/pexels-photo-8434635.jpeg?auto=compress&cs=tinysrgb&w=1050',
  servicesRegister: 'https://images.pexels.com/photos/18313600/pexels-photo-18313600.jpeg?auto=compress&cs=tinysrgb&w=1050',
  howHero: 'https://images.pexels.com/photos/16961398/pexels-photo-16961398.jpeg?auto=compress&cs=tinysrgb&w=1050',
  stepExplore: 'https://images.pexels.com/photos/16395150/pexels-photo-16395150.jpeg?auto=compress&cs=tinysrgb&w=1050',
  stepRegister: 'https://images.pexels.com/photos/14297599/pexels-photo-14297599.jpeg?auto=compress&cs=tinysrgb&w=1050',
  stepSymptoms: 'https://images.pexels.com/photos/6235662/pexels-photo-6235662.jpeg?auto=compress&cs=tinysrgb&w=1050',
  stepGuidance: 'https://images.pexels.com/photos/7469233/pexels-photo-7469233.jpeg?auto=compress&cs=tinysrgb&w=1050',
  stepTrack: 'https://images.pexels.com/photos/19852647/pexels-photo-19852647.jpeg?auto=compress&cs=tinysrgb&w=1050',
  stepClinic: 'https://images.pexels.com/photos/6235648/pexels-photo-6235648.jpeg?auto=compress&cs=tinysrgb&w=1050',
};
const publicNavigation = ['Home', 'About Us', 'Services', 'How It Works', 'Safety & Toxins', 'Nearby Veterinary Clinics'];
const commonQuestions = [
  ['What is VetCare Meadow?', 'A digital pet-care learning and record-management platform for dog and cat owners. It provides educational information and account-based pet records.'],
  ['Is VetCare Meadow free?', 'The currently available website features are free to use. Third-party services may have usage limits; veterinary consultations, when arranged directly with clinics, may involve separate fees.'],
  ['Can I use the AI Pet Assistant without an account?', 'The app includes a guest AI interface. Messages work only when the public AI service is enabled and the provider is available.'],
  ['Can VetCare Meadow diagnose my pet?', 'No. AI content and symptom guidance may be incomplete or incorrect and cannot confirm a diagnosis or replace veterinary treatment.'],
  ['Can I manage multiple pets?', 'Yes. Registered users can create multiple pet profiles and organize their separate records.'],
  ['Can I download my pet’s health records?', 'Authenticated users can download supported veterinary summary PDFs for saved observations.'],
];
const stepsFAQ = [
  ['How do I create an account?', 'Select Get Started or Sign Up, complete registration, and then log in.'],
  ['How do I add my pet?', 'Log in, go to My Pets, and select Add Pet.'],
  ['How does symptom assessment work?', 'Select a registered pet, describe observed symptoms and duration, and review the available guidance.'],
  ['Can I use the AI Pet Assistant without logging in?', 'Yes, if the public AI feature is enabled in the backend; service limits may apply.'],
  ['Can I save previous health assessments?', 'Saved observations are stored under the account and selected registered pet.'],
  ['How do I download veterinary reports?', 'Open a saved observation within your pet’s health records and use the available PDF download action.'],
  ['What should I do during an emergency?', 'Seek urgent veterinary help. Do not delay care for an AI response or a form.'],
  ['How can I find a veterinary clinic?', 'Open the public Veterinary Clinic Finder, choose your current location or search a town, and view clinics and driving routes on the same page.'],
];
function Photo({ name = 'homeHero', alt, eager = false, className = '' }) {
  const local = `${import.meta.env.BASE_URL}vetcare-public/${name}.jpg`;
  const [source, setSource] = useState(local);
  const [failed, setFailed] = useState(false);
  function onImageError() {
    if (source === local) setSource(photos[name]);
    else setFailed(true);
  }
  return <div className={`pm-photo ${className}`}>
    {failed ? <div className="pm-photo-fallback"><PawPrint size={40} /><span>Photo temporarily unavailable</span></div> :
      <img src={source} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={onImageError} />}
  </div>;
}
function CTA({ children, onClick, secondary = false, light = false }) {
  return <button type="button" onClick={onClick} className={`pm-button ${secondary ? 'pm-button-outline' : 'pm-button-primary'} ${light ? 'pm-button-light' : ''}`}>
    {children} <ArrowRight size={18} aria-hidden="true" />
  </button>;
}
function SectionIntro({ eyebrow, title, description, center = false }) {
  return <div className={`pm-section-intro ${center ? 'pm-center' : ''}`}>
    {eyebrow && <p className="pm-eyebrow">{eyebrow}</p>}
    <h2>{title}</h2>
    {description && <p>{description}</p>}
  </div>;
}
function Accordion({ items }) {
  return <div className="pm-faq-list">
    {items.map(([question, answer]) => <details key={question} className="pm-faq-item">
      <summary>{question}<ChevronRight size={20} aria-hidden="true" /></summary>
      <p>{answer}</p>
    </details>)}
  </div>;
}
function Hero({ eyebrow, title, description, photo = 'homeHero', alt, actions, reverse = false }) {
  return <section className={`pm-hero ${reverse ? 'pm-hero-soft' : ''}`}>
    <div className="pm-container pm-hero-inner">
      <div className="pm-hero-text">
        <p className="pm-eyebrow"><PawPrint size={16} aria-hidden="true" /> {eyebrow}</p>
        <h1>{title}</h1>
        <p className="pm-lead">{description}</p>
        <div className="pm-actions">{actions}</div>
        <p className="pm-trustline"><ShieldCheck size={17} aria-hidden="true"/> Educational guidance and organized pet-care records</p>
      </div>
      <Photo name={photo} eager alt={alt} className="pm-hero-image" />
    </div>
  </section>;
}
function ServiceTile({ icon: Icon, title, detail, action, onClick, tag }) {
  return <article className="pm-tile pm-service-tile">
    <span className="pm-icon"><Icon size={23} aria-hidden="true" /></span>
    {tag && <p className="pm-tag">{tag}</p>}
    <h3>{title}</h3>
    <p>{detail}</p>
    <button type="button" className="pm-link" onClick={onClick}>{action} <ArrowRight size={16} aria-hidden="true" /></button>
  </article>;
}
function FinalCTA({ title = 'A Healthier Tomorrow Starts Today.', detail, primary, secondary }) {
  return <section className="pm-final-cta"><div className="pm-container pm-final-inner">
    <div><p className="pm-eyebrow">YOUR NEXT STEP</p><h2>{title}</h2><p>{detail}</p></div>
    <div className="pm-actions">{primary}{secondary}</div>
  </div></section>;
}
function Home({ goTo, onGuestShortcut }) {
  const day = Math.floor(Date.now() / 86400000);
  const tip = petTips[day % petTips.length];
  const fact = petFacts[day % petFacts.length];
  const serviceCards = [
    { icon: Stethoscope, title: 'Symptom Assessment', detail: 'Record what you observe and explore preliminary guidance—not a diagnosis.', target: 'Symptom Assessment', locked: true },
    { icon: MessageCircle, title: 'AI Pet Assistant', detail: 'Ask about behavior, nutrition, grooming, and everyday pet-care questions.', target: 'AI Pet Assistant' },
    { icon: PawPrint, title: 'Pet Management', detail: 'Keep pet profiles, saved symptoms, and reports organized in one place.', target: 'My Pets', locked: true },
    { icon: MapPin, title: 'Find a Veterinarian', detail: 'Explore veterinary clinics and prepare for professional care.', target: 'Nearby Veterinary Clinics' },
  ];
  const signs = ['Loss of appetite', 'Unusual tiredness', 'Excessive scratching', 'Vomiting or diarrhea', 'Changes in behavior', 'Persistent coughing'];
  const habits = [
    [Apple, 'Balanced nutrition', 'Choose complete food suited to your pet and follow appropriate portions.'],
    [Droplets, 'Fresh drinking water', 'Make clean water available throughout the day.'],
    [Dumbbell, 'Movement & play', 'Plan comfortable exercise and enrichment for your pet.'],
    [Brush, 'Grooming & hygiene', 'Maintain a gentle routine and notice changes in skin or coat.'],
    [CalendarDays, 'Preventive care', 'Keep track of veterinary checkups and recommended prevention.'],
    [House, 'Safer home', 'Store medications and hazardous products out of reach.'],
  ];
  return <main className="pm-site">
    <Hero eyebrow="PET HEALTH • LEARNING • WELLNESS" title="Better Care for Every Paw." description="Your trusted digital companion for healthier, happier pets. Understand your pet's symptoms, explore useful pet care information, manage health records, and find veterinary clinics whenever you need them." alt="Dog and cat together outside in natural light" actions={<>
      <CTA onClick={() => goTo('Register')}>Get Started</CTA>
      <CTA secondary onClick={() => onGuestShortcut('AI Pet Assistant')}>Ask Pet Assistant</CTA>
    </>} />
    <section className="pm-section pm-container" id="pm-services">
      <SectionIntro eyebrow="ALL IN ONE PLACE" title="Everything Your Pet Needs, in One Place" description="Discover practical digital tools designed to help you understand, monitor, and manage your pet’s health." center />
      <div className="pm-grid pm-grid-4">{serviceCards.map(({ icon, title, detail, target, locked }) =>
        <ServiceTile key={title} icon={icon} title={title} detail={detail} tag={locked ? 'Account feature' : 'Public access'} action="Explore feature" onClick={() => onGuestShortcut(target, Boolean(locked))} />)}</div>
    </section>
    <section className="pm-section pm-section-tint"><div className="pm-container pm-split">
      <Photo name="homeFamily" alt="A dog and cat resting together in warm natural light" />
      <div><SectionIntro eyebrow="THE HEART OF PET CARE" title="Because They Are Family" description="Every pet deserves attentive and informed care. VetCare Meadow helps pet owners recognize potential concerns, understand everyday wellness needs, and make more informed decisions throughout their pets' lives."/>
        <div className="pm-feature-lines"><p><Heart size={18}/> A little attention each day makes a difference.</p><p><ClipboardList size={18}/> Keep meaningful health observations in one place.</p></div>
        <CTA onClick={() => goTo('Services')}>Explore Our Services</CTA>
      </div>
    </div></section>
    <section className="pm-section pm-container pm-split pm-split-reverse">
      <div><SectionIntro eyebrow="NOTICE CHANGES" title="Recognize the Signs Early" description="Changes in appetite, activity, skin, digestion, or breathing can have many causes. Persistent, severe, or worsening signs deserve veterinary assessment."/>
        <ul className="pm-checkgrid">{signs.map(s => <li key={s}><CheckCircle2 size={17}/>{s}</li>)}</ul>
        <CTA onClick={() => onGuestShortcut('Symptom Assessment', true)}>Start Symptom Assessment</CTA>
      </div>
      <Photo name="homeSigns" alt="Veterinary professional checking a dog" />
    </section>
    <section className="pm-section pm-section-tint"><div className="pm-container">
      <SectionIntro eyebrow="BETTER EVERYDAY HABITS" title="Small Habits, Healthier Pets" description="Small, consistent routines support everyday well-being." center />
      <div className="pm-grid pm-grid-3">{habits.map(([Icon, title, desc]) => <article key={title} className="pm-tile pm-habit"><span className="pm-icon"><Icon size={23}/></span><h3>{title}</h3><p>{desc}</p></article>)}</div>
    </div></section>
    <section className="pm-section pm-container"><SectionIntro eyebrow="LEARN SOMETHING NEW" title="A Little Pet Wisdom Every Day" center />
      <div className="pm-grid pm-grid-2">
        <article className="pm-fact-card"><span className="pm-icon"><Leaf size={22}/></span><p className="pm-eyebrow">PET CARE TIP OF THE DAY</p><h3>{tip}</h3><p>Small changes can make care more comfortable and consistent.</p></article>
        <article className="pm-fact-card pm-fact-white"><span className="pm-icon"><Lightbulb size={22}/></span><p className="pm-eyebrow">DID YOU KNOW?</p><h3>{fact}</h3><p>Discover more about how cats and dogs behave and thrive.</p></article>
      </div>
      <p className="pm-small pm-source">Further reading: {learningSources.map((s,i)=><span key={s.url}>{i>0?' · ':''}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>)}</p>
    </section>
    <section className="pm-section"><div className="pm-container"><div className="pm-emergency">
      <span className="pm-icon pm-alert-icon"><ShieldAlert size={28}/></span>
      <div><p className="pm-eyebrow">EMERGENCY AWARENESS</p><h2>Know When to Seek Urgent Help</h2><p>Difficulty breathing, collapse, seizures, suspected poisoning, severe bleeding, or serious injuries may require immediate veterinary attention. Do not delay emergency care to complete an AI assessment.</p></div>
      <CTA onClick={() => onGuestShortcut('Nearby Veterinary Clinics')}>Find a Veterinary Clinic</CTA>
    </div></div></section>
    <section className="pm-section pm-container"><SectionIntro eyebrow="QUESTIONS ANSWERED" title="Frequently Asked Questions" center /><Accordion items={commonQuestions}/></section>
    <FinalCTA detail="Take the next step toward more informed and responsible pet care with VetCare Meadow." primary={<CTA light onClick={() => goTo('Register')}>Create Your Account</CTA>} secondary={<CTA light secondary onClick={() => goTo('Services')}>Explore Our Services</CTA>}/>
  </main>;
}
function About({ goTo }) {
  const values = [[Heart, 'Compassion', 'Putting animal well-being first.'], [Eye, 'Accessibility', 'Making reliable information easier to explore.'], [ShieldCheck, 'Responsibility', 'Encouraging safe, informed decisions.'], [LockKeyhole, 'Privacy', 'Respecting account and pet information.'], [Lightbulb, 'Innovation', 'Helping owners organize everyday care.']];
  return <main className="pm-site">
    <Hero eyebrow="ABOUT VETCARE MEADOW" title="Compassion for Pets. Confidence for Owners." description="We believe informed pet owners can make better decisions for their furry companions. VetCare Meadow combines accessible education, preliminary symptom guidance, and organized pet health tools." photo="aboutHero" alt="Veterinary checkup in a clinic" actions={<CTA onClick={() => goTo('Services')}>Explore Services</CTA>}/>
    <section className="pm-section pm-container pm-split"><Photo name="aboutWho" alt="Pet owner walking a dog in a green park"/><div><SectionIntro eyebrow="WHO WE ARE" title="A Thoughtful Companion for Pet Owners" description="VetCare Meadow is a digital platform supporting responsible pet ownership with educational resources, owner-reported observations, and organized pet health records. It encourages timely professional veterinary care."/><p className="pm-muted">Our mission is to help owners feel more prepared when caring for dogs and cats, without presenting technology as a substitute for clinical expertise.</p></div></section>
    <section className="pm-section pm-section-tint"><div className="pm-container pm-grid pm-grid-2">
      <article className="pm-tile pm-statement"><span className="pm-icon"><Target/></span><h2>Our Mission</h2><p>To make pet health information and management tools more accessible, helping owners provide informed and responsible care.</p></article>
      <article className="pm-tile pm-statement"><span className="pm-icon"><Eye/></span><h2>Our Vision</h2><p>A future where technology empowers pet owners to recognize health concerns, maintain organized health information, and make better decisions for their companions.</p></article>
    </div></section>
    <section className="pm-section pm-container"><SectionIntro eyebrow="OUR GUIDING PRINCIPLES" title="What We Value" center /><div className="pm-grid pm-grid-5">{values.map(([Icon,title,detail])=><article className="pm-tile pm-value" key={title}><span className="pm-icon"><Icon size={21}/></span><h3>{title}</h3><p>{detail}</p></article>)}</div></section>
    <section className="pm-section pm-section-tint"><div className="pm-container pm-split pm-split-reverse"><div><SectionIntro eyebrow="WHY WE CREATED VETCARE MEADOW" title="Better Information. More Organized Care." description="When pets develop unfamiliar symptoms, it can be difficult to find relevant information and remember previous observations. We created VetCare Meadow to help organize those details and make educational guidance easier to access."/><CTA onClick={() => goTo('How It Works')}>See How It Works</CTA></div><Photo name="aboutOrigin" alt="Cat receiving veterinary attention"/></div></section>
    <section className="pm-section pm-container"><div className="pm-commitment"><span className="pm-icon"><ShieldCheck/></span><div><SectionIntro eyebrow="OUR RESPONSIBILITY" title="Support Pet Owners, Not Replace Veterinarians" description="AI-generated content can be wrong or incomplete. VetCare Meadow does not diagnose conditions, prescribe treatment, or replace veterinary examinations. If you suspect an emergency, seek urgent professional care."/></div></div></section>
    <FinalCTA title="Together, We Can Make Pet Care Better." detail="Explore the tools and resources created to support your everyday pet-care journey." primary={<CTA light onClick={()=>goTo('Services')}>Explore Our Services</CTA>}/>
  </main>;
}
const services = [
  { icon: Stethoscope, title: 'Pet Symptom Assessment', detail: 'Describe observed changes, review preliminary guidance, and identify warning signs.', action: 'Start Assessment', target: 'Symptom Assessment', locked: true, photo: 'svcSymptoms' },
  { icon: MessageCircle, title: 'AI Pet Assistant', detail: 'Ask educational questions about nutrition, behavior, grooming, safety, and wellness.', action: 'Ask Pet Assistant', target: 'AI Pet Assistant', photo: 'svcAssistant' },
  { icon: PawPrint, title: 'Pet Health Management', detail: 'Manage multiple pets and organize their individual health observations and histories.', action: 'Manage My Pets', target: 'My Pets', locked: true, photo: 'svcPets' },
  { icon: FileText, title: 'Veterinary Summary Reports', detail: 'Download supported PDF summaries of saved observations to discuss with your veterinarian.', action: 'View Health Records', target: 'My Pets', locked: true, photo: 'svcReports' },
  { icon: MapPin, title: 'Veterinary Clinic Locator', detail: 'Find veterinary clinics and see driving directions on our embedded map without leaving VetCare Meadow.', action: 'Find a Clinic', target: 'Nearby Veterinary Clinics', photo: 'svcClinics' },
  { icon: ShieldAlert, title: 'Safety & Toxins Information', detail: 'Learn about common hazards for dogs and cats and the signs of emergencies.', action: 'Explore Safety Guide', target: 'Safety & Toxins', photo: 'svcSafety' },
];
function Services({ goTo, onGuestShortcut }) {
  const comparison = [
    ['Pet-care articles and safety guidance', 'Yes', 'Yes'],
    ['Guest AI Pet Assistant', 'When public AI is enabled', 'Yes'],
    ['Clinic Locator', 'Yes', 'Yes'],
    ['Symptom Assessment', 'Login required', 'Yes'],
    ['Saved Pet Profiles', 'No', 'Yes'],
    ['Per-pet Health History & PDFs', 'No', 'Yes'],
  ];
  return <main className="pm-site">
    <Hero eyebrow="OUR SERVICES" title="Smarter Tools for Healthier Pets." description="Explore digital pet care services designed to help you understand, monitor, and manage your pet’s health with confidence." photo="servicesHero" alt="Veterinary team caring for a dog" actions={<CTA onClick={()=>onGuestShortcut('AI Pet Assistant')}>Ask Pet Assistant</CTA>}/>
    <section className="pm-section pm-container"><SectionIntro eyebrow="WHAT YOU CAN DO" title="Explore Our Pet-Care Tools" description="Every feature is designed to support practical care, useful learning, or organized records." center/>
      <div className="pm-grid pm-grid-3">{services.map(s=><article className="pm-tile pm-photo-service" key={s.title}>
        <Photo name={s.photo} alt={`Pet-care photograph representing ${s.title}`} />
        <div className="pm-service-content"><span className="pm-icon"><s.icon size={22}/></span><p className="pm-tag">{s.locked?'REGISTERED USERS':'PUBLIC FEATURE'}</p><h3>{s.title}</h3><p>{s.detail}</p><button type="button" className="pm-link" onClick={()=>onGuestShortcut(s.target, Boolean(s.locked))}>{s.action}<ArrowRight size={17}/></button></div>
      </article>)}</div>
    </section>
    <section className="pm-section pm-section-tint"><div className="pm-container"><SectionIntro eyebrow="YOUR OPTIONS" title="Explore as a Guest or Create an Account" center description="Public resources let you learn; an account helps you save and manage information for individual pets." />
      <div className="pm-table-scroll"><table className="pm-comparison"><thead><tr><th scope="col">Feature</th><th scope="col">Guest</th><th scope="col">Registered owner</th></tr></thead><tbody>{comparison.map(([feature,guest,reg])=><tr key={feature}><th scope="row">{feature}</th><td>{guest}</td><td>{reg}</td></tr>)}</tbody></table></div>
      <p className="pm-small pm-muted">Some services, especially AI chat and clinic search, require backend configuration and may have availability limits.</p>
    </div></section>
    <section className="pm-section pm-container pm-split"><div><SectionIntro eyebrow="WHY REGISTER?" title="A Home for Every Pet’s Health Story" description="Registered users can create multiple pet profiles, connect recorded symptoms to the right animal, revisit assessments, and prepare veterinary summaries."/><ul className="pm-checkgrid pm-checkgrid-single">{['Organized pet profiles','Saved symptom observations','Individual health histories','Veterinary summary PDFs','Account-based record access'].map(t=><li key={t}><CheckCircle2 size={17}/>{t}</li>)}</ul><CTA onClick={()=>goTo('Register')}>Create Free Account</CTA></div><Photo name="servicesRegister" alt="Person and dog spending time outdoors"/></section>
  </main>;
}
function HowItWorks({ goTo, onGuestShortcut }) {
  const steps = [
    [Search, 'Explore or Create an Account', 'Explore public pet-care information or register to unlock personalized records.', 'stepExplore'],
    [PawPrint, 'Add Your Pet', 'Create a pet profile with name, species, breed, age, and other supported details.', 'stepRegister'],
    [ClipboardList, 'Describe the Symptoms', 'Select observed symptoms and provide duration or other useful notes.', 'stepSymptoms'],
    [Lightbulb, 'Receive Preliminary Guidance', 'Review educational explanations, possible concerns, and emergency warnings.', 'stepGuidance'],
    [HeartPulse, 'Track Your Pet’s Health', 'Save records and revisit observations or veterinary PDF summaries for each pet.', 'stepTrack'],
    [MapPin, 'Connect with Professional Care', 'Find clinics and share relevant owner-recorded information with your veterinarian.', 'stepClinic'],
  ];
  return <main className="pm-site">
    <Hero eyebrow="YOUR PET-CARE JOURNEY" title="Your Pet’s Health Journey Starts Here." description="Taking better care of your pet doesn’t have to be complicated. Explore VetCare Meadow in a few simple steps." photo="howHero" alt="Pet owner walking dogs in a sunny park" actions={<CTA onClick={()=>goTo('Register')}>Get Started</CTA>}/>
    <section className="pm-section pm-container"><SectionIntro eyebrow="SIX SIMPLE STEPS" title="How VetCare Meadow Works" description="From a first question to organized observations, follow a clear path through the tools." center/>
      <ol className="pm-steps">{steps.map(([Icon,title,desc,photo],i)=><li className="pm-step" key={title}>
        <div className="pm-step-number">{String(i+1).padStart(2,'0')}</div>
        <Photo name={photo} alt={`Photo showing pet care for step ${i+1}`} />
        <div><span className="pm-icon"><Icon size={21}/></span><h3>{title}</h3><p>{desc}</p></div>
      </li>)}</ol>
    </section>
    <section className="pm-section pm-section-tint"><div className="pm-container pm-grid pm-grid-2">
      <article className="pm-tile pm-journey"><span className="pm-icon"><BookOpen/></span><h2>Explore as a Guest</h2><p>Read educational content, browse the Safety & Toxins guide, and ask general AI questions if public access is enabled.</p><CTA secondary onClick={()=>onGuestShortcut('Safety & Toxins')}>Explore as Guest</CTA></article>
      <article className="pm-tile pm-journey"><span className="pm-icon"><UserRound/></span><h2>Track Care with an Account</h2><p>Register pets, save assessments, organize past observations, and download supported summary reports.</p><CTA onClick={()=>goTo('Register')}>Create an Account</CTA></article>
    </div></section>
    <section className="pm-section pm-container"><div className="pm-commitment"><span className="pm-icon"><ShieldAlert/></span><div><SectionIntro eyebrow="UNDERSTANDING AI" title="Guidance Is Not a Diagnosis" description="AI can help explain general pet-care topics and suggest possible reasons for observations, but it can be inaccurate. Only a licensed veterinarian can provide a professional evaluation. Difficulty breathing, collapse, seizures, serious injury, or suspected poisoning needs urgent attention—not an AI conversation."/></div></div></section>
    <section className="pm-section pm-container"><SectionIntro eyebrow="NEED HELP?" title="Frequently Asked Questions" center/><Accordion items={stepsFAQ}/></section>
    <FinalCTA title="Ready to Get Started?" detail="Discover a simpler way to understand and manage your pet’s health with VetCare Meadow." primary={<CTA light onClick={()=>goTo('Register')}>Get Started</CTA>} secondary={<CTA light secondary onClick={()=>goTo('Services')}>Explore Services</CTA>}/>
  </main>;
}
export default function PublicMarketingPage({ page, goTo, onGuestShortcut }) {
  useEffect(() => { window.scrollTo({ top:0, behavior:'auto' }); }, [page]);
  if (page === 'About Us') return <About goTo={goTo} />;
  if (page === 'Services') return <Services goTo={goTo} onGuestShortcut={onGuestShortcut} />;
  if (page === 'How It Works') return <HowItWorks goTo={goTo} onGuestShortcut={onGuestShortcut} />;
  return <Home goTo={goTo} onGuestShortcut={onGuestShortcut} />;
}
export function PublicMarketingHeader({ page, onNavigate }) {
  const [open,setOpen] = useState(false);
  useEffect(()=>setOpen(false),[page]);
  function navigate(destination){ setOpen(false); onNavigate(destination); }
  return <header className="pm-header"><div className="pm-container pm-header-inner">
    <button type="button" className="pm-brand" onClick={()=>navigate('Home')} aria-label="VetCare Meadow Home"><span className="pm-brand-icon"><PawPrint size={23}/></span><span>VetCare Meadow</span></button>
    <button type="button" className="pm-mobile-toggle" aria-controls="vetcare-public-nav" aria-expanded={open} aria-label={open?'Close navigation':'Open navigation'} onClick={()=>setOpen(v=>!v)}>{open?<X size={23}/>:<Menu size={23}/>}</button>
    <nav id="vetcare-public-nav" className={`pm-public-nav ${open?'pm-nav-open':''}`} aria-label="Public navigation">
      {publicNavigation.map(name=><button type="button" key={name} className={page===name?'pm-current':''} onClick={()=>navigate(name)} aria-current={page===name?'page':undefined}>{name === 'Nearby Veterinary Clinics' ? 'Clinic Finder' : name}</button>)}
      <div className="pm-account-links"><button type="button" className="pm-login" onClick={()=>navigate('Login')}>Login</button><button type="button" className="pm-signup" onClick={()=>navigate('Register')}>Sign Up</button></div>
    </nav>
  </div></header>;
}
export function PublicMarketingFooter({ onNavigate, onGuestShortcut }) {
  const sections = [
    ['Quick Links', [['Home','Home'],['About Us','About Us'],['Services','Services'],['How It Works','How It Works']]],
    ['Pet Care Resources', [['AI Pet Assistant','AI Pet Assistant'],['Symptom Assessment','Symptom Assessment'],['Safety & Toxins','Safety & Toxins'],['Veterinary Clinic Locator','Nearby Veterinary Clinics']]],
    ['Account', [['Login','Login'],['Sign Up','Register'],['Forgot Password','Forgot Password']]],
  ];
  function open(target){ if(['AI Pet Assistant','Safety & Toxins','Nearby Veterinary Clinics'].includes(target)) onGuestShortcut(target); else if(['Symptom Assessment'].includes(target)) onGuestShortcut(target,true); else onNavigate(target); }
  return <footer className="pm-footer"><div className="pm-container">
    <div className="pm-footer-grid"><div className="pm-footer-about"><div className="pm-footer-brand"><PawPrint size={24}/> VetCare Meadow</div><p>Better care for every paw. Supporting informed and responsible pet ownership through educational digital tools.</p><p className="pm-small">Educational pet-care information and owner-reported records. Not a substitute for veterinary diagnosis or treatment.</p></div>
      {sections.map(([title,links])=><div key={title} className="pm-footer-group"><h2>{title}</h2>{links.map(([label,target])=><button key={label} type="button" onClick={()=>open(target)}>{label}</button>)}</div>)}
    </div>
    <div className="pm-footer-bottom"><span>© {new Date().getFullYear()} VetCare Meadow</span><span>Better information • More organized pet care</span></div>
  </div></footer>;
}
