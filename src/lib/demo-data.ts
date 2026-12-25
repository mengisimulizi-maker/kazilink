// Demo/fallback data used when the database is unavailable so the site remains browsable.

export const demoCategories = [
  { id: 1, name: "Accounting & Finance", slug: "accounting-finance", description: "", isActive: true, sortOrder: 1, createdAt: new Date() },
  { id: 2, name: "Technology & IT", slug: "technology-it", description: "", isActive: true, sortOrder: 2, createdAt: new Date() },
  { id: 3, name: "Health & Medical", slug: "health-medical", description: "", isActive: true, sortOrder: 3, createdAt: new Date() },
  { id: 4, name: "Education & Training", slug: "education-training", description: "", isActive: true, sortOrder: 4, createdAt: new Date() },
  { id: 5, name: "Engineering", slug: "engineering", description: "", isActive: true, sortOrder: 5, createdAt: new Date() },
  { id: 6, name: "Transport & Logistics", slug: "transport-logistics", description: "", isActive: true, sortOrder: 6, createdAt: new Date() },
  { id: 7, name: "Sales & Marketing", slug: "sales-marketing", description: "", isActive: true, sortOrder: 7, createdAt: new Date() },
  { id: 8, name: "Hospitality", slug: "hospitality", description: "", isActive: true, sortOrder: 8, createdAt: new Date() },
  { id: 9, name: "Supermarket & Retail", slug: "supermarket-retail", description: "", isActive: true, sortOrder: 9, createdAt: new Date() },
  { id: 10, name: "Customer Service", slug: "customer-service", description: "", isActive: true, sortOrder: 10, createdAt: new Date() },
  { id: 11, name: "Administration & Office", slug: "administration-office", description: "", isActive: true, sortOrder: 11, createdAt: new Date() },
  { id: 12, name: "Construction & Trades", slug: "construction-trades", description: "", isActive: true, sortOrder: 12, createdAt: new Date() },
  { id: 13, name: "Agriculture & Farming", slug: "agriculture-farming", description: "", isActive: true, sortOrder: 13, createdAt: new Date() },
  { id: 14, name: "Security & Safety", slug: "security-safety", description: "", isActive: true, sortOrder: 14, createdAt: new Date() },
  { id: 15, name: "Cleaning & Housekeeping", slug: "cleaning-housekeeping", description: "", isActive: true, sortOrder: 15, createdAt: new Date() },
  { id: 16, name: "Beauty & Wellness", slug: "beauty-wellness", description: "", isActive: true, sortOrder: 16, createdAt: new Date() },
  { id: 17, name: "Manufacturing & Production", slug: "manufacturing-production", description: "", isActive: true, sortOrder: 17, createdAt: new Date() },
  { id: 18, name: "Media & Creative", slug: "media-creative", description: "", isActive: true, sortOrder: 18, createdAt: new Date() },
  { id: 19, name: "Telecommunications", slug: "telecommunications", description: "", isActive: true, sortOrder: 19, createdAt: new Date() },
  { id: 20, name: "Real Estate & Property", slug: "real-estate-property", description: "", isActive: true, sortOrder: 20, createdAt: new Date() },
  { id: 21, name: "NGO & Community", slug: "ngo-community", description: "", isActive: true, sortOrder: 21, createdAt: new Date() },
  { id: 22, name: "Mining & Energy", slug: "mining-energy", description: "", isActive: true, sortOrder: 22, createdAt: new Date() },
  { id: 23, name: "Legal & Compliance", slug: "legal-compliance", description: "", isActive: true, sortOrder: 23, createdAt: new Date() },
  { id: 24, name: "Banking & Microfinance", slug: "banking-microfinance", description: "", isActive: true, sortOrder: 24, createdAt: new Date() },
  { id: 25, name: "Tourism & Travel", slug: "tourism-travel", description: "", isActive: true, sortOrder: 25, createdAt: new Date() },
];

const now = new Date();
const daysAgo = (n: number) => new Date(now.getTime() - n * 86400000);
const daysFromNow = (n: number) => new Date(now.getTime() + n * 86400000);

function job(overrides: Record<string, any>) {
  return {
    id: 0,
    employerId: 1,
    categoryId: 1,
    title: "",
    slug: "",
    location: "Dar es Salaam",
    employmentType: "full_time",
    experienceLevel: "mid",
    educationLevel: "bachelor",
    salaryMin: 800000,
    salaryMax: 1500000,
    currency: "TZS",
    skills: "Communication, Teamwork",
    description: "We are looking for a motivated professional to join our team. This is a verified opportunity from a trusted employer on KaziLink.",
    responsibilities: "Carry out assigned duties professionally.\nCollaborate with team members.\nReport progress to management.",
    applicationInstructions: "Click Apply on KaziLink to submit your application.",
    deadline: daysFromNow(21),
    status: "published",
    isFeatured: false,
    reviewNote: "",
    views: 120,
    publishedAt: daysAgo(2),
    createdAt: daysAgo(3),
    updatedAt: daysAgo(2),
    ...overrides,
  };
}

export const demoJobs = [
  { j: job({ id: 1, categoryId: 1, title: "Accountant", slug: "accountant-dar-es-salaam", location: "Dar es Salaam", employmentType: "full_time", experienceLevel: "mid", educationLevel: "bachelor", salaryMin: 1200000, salaryMax: 2000000, skills: "Accounting, Excel, Tally, Reporting", isFeatured: true, views: 342, publishedAt: daysAgo(1) }), companyName: "Mwananchi Traders Ltd", logoFileId: null, categoryName: "Accounting & Finance", categorySlug: "accounting-finance", applicationCount: 12 },
  { j: job({ id: 2, categoryId: 2, title: "Software Developer", slug: "software-developer-dar-es-salaam", location: "Dar es Salaam", employmentType: "full_time", experienceLevel: "mid", educationLevel: "bachelor", salaryMin: 1500000, salaryMax: 3000000, skills: "JavaScript, React, Node.js, SQL", isFeatured: true, views: 510, publishedAt: daysAgo(1) }), companyName: "TechSavvy Tanzania", logoFileId: null, categoryName: "Technology & IT", categorySlug: "technology-it", applicationCount: 28 },
  { j: job({ id: 3, categoryId: 7, title: "Sales Representative", slug: "sales-representative-arusha", location: "Arusha", employmentType: "full_time", experienceLevel: "entry", educationLevel: "diploma", salaryMin: 600000, salaryMax: 1200000, skills: "Sales, Communication, Negotiation", isFeatured: true, views: 198, publishedAt: daysAgo(2) }), companyName: "Kilimanjaro Supplies", logoFileId: null, categoryName: "Sales & Marketing", categorySlug: "sales-marketing", applicationCount: 9 },
  { j: job({ id: 4, categoryId: 3, title: "Registered Nurse", slug: "registered-nurse-mwanza", location: "Mwanza", employmentType: "full_time", experienceLevel: "mid", educationLevel: "diploma", salaryMin: 900000, salaryMax: 1600000, skills: "Nursing, Patient Care, Clinical Skills", isFeatured: false, views: 156, publishedAt: daysAgo(2) }), companyName: "Lakeview Health Centre", logoFileId: null, categoryName: "Health & Medical", categorySlug: "health-medical", applicationCount: 7 },
  { j: job({ id: 5, categoryId: 6, title: "Logistics Coordinator", slug: "logistics-coordinator-dodoma", location: "Dodoma", employmentType: "contract", experienceLevel: "mid", educationLevel: "bachelor", salaryMin: 1000000, salaryMax: 1800000, skills: "Logistics, Planning, Fleet Management", isFeatured: false, views: 134, publishedAt: daysAgo(3) }), companyName: "TransLink Logistics", logoFileId: null, categoryName: "Transport & Logistics", categorySlug: "transport-logistics", applicationCount: 5 },
  { j: job({ id: 6, categoryId: 4, title: "Secondary School Teacher", slug: "secondary-school-teacher-mbeya", location: "Mbeya", employmentType: "full_time", experienceLevel: "entry", educationLevel: "bachelor", salaryMin: 700000, salaryMax: 1100000, skills: "Teaching, Lesson Planning, Classroom Management", isFeatured: false, views: 89, publishedAt: daysAgo(3) }), companyName: "Bright Future Academy", logoFileId: null, categoryName: "Education & Training", categorySlug: "education-training", applicationCount: 4 },
  { j: job({ id: 7, categoryId: 5, title: "Civil Engineer", slug: "civil-engineer-dar-es-salaam", location: "Dar es Salaam", employmentType: "full_time", experienceLevel: "senior", educationLevel: "bachelor", salaryMin: 2000000, salaryMax: 3500000, skills: "AutoCAD, Project Management, Site Supervision", isFeatured: false, views: 221, publishedAt: daysAgo(4) }), companyName: "Jengo Builders Ltd", logoFileId: null, categoryName: "Engineering", categorySlug: "engineering", applicationCount: 11 },
  { j: job({ id: 8, categoryId: 8, title: "Hotel Front Desk Officer", slug: "hotel-front-desk-officer-zanzibar", location: "Zanzibar", employmentType: "full_time", experienceLevel: "entry", educationLevel: "certificate", salaryMin: 500000, salaryMax: 900000, skills: "Customer Service, Communication, Booking Systems", isFeatured: false, views: 167, publishedAt: daysAgo(1) }), companyName: "Zanzibar Pearl Hotel", logoFileId: null, categoryName: "Hospitality", categorySlug: "hospitality", applicationCount: 15 },
  { j: job({ id: 9, categoryId: 2, title: "IT Support Officer", slug: "it-support-officer-dar-es-salaam", location: "Dar es Salaam", employmentType: "full_time", experienceLevel: "entry", educationLevel: "diploma", salaryMin: 800000, salaryMax: 1400000, skills: "IT Support, Networking, Troubleshooting, Windows", isFeatured: false, views: 203, publishedAt: daysAgo(1) }), companyName: "TechSavvy Tanzania", logoFileId: null, categoryName: "Technology & IT", categorySlug: "technology-it", applicationCount: 16 },
  { j: job({ id: 10, categoryId: 1, title: "Junior Accounts Assistant", slug: "junior-accounts-assistant-morogoro", location: "Morogoro", employmentType: "full_time", experienceLevel: "entry", educationLevel: "diploma", salaryMin: 600000, salaryMax: 1000000, skills: "Bookkeeping, Excel, Invoicing", isFeatured: false, views: 98, publishedAt: daysAgo(2) }), companyName: "Mwananchi Traders Ltd", logoFileId: null, categoryName: "Accounting & Finance", categorySlug: "accounting-finance", applicationCount: 6 },
  { j: job({ id: 11, categoryId: 7, title: "Digital Marketing Officer", slug: "digital-marketing-officer-dar-es-salaam", location: "Dar es Salaam", employmentType: "full_time", experienceLevel: "mid", educationLevel: "bachelor", salaryMin: 1000000, salaryMax: 1800000, skills: "Social Media, SEO, Content Marketing, Analytics", isFeatured: false, views: 264, publishedAt: daysAgo(1) }), companyName: "Kilimanjaro Supplies", logoFileId: null, categoryName: "Sales & Marketing", categorySlug: "sales-marketing", applicationCount: 19 },
  { j: job({ id: 12, categoryId: 3, title: "Pharmacy Technician", slug: "pharmacy-technician-tanga", location: "Tanga", employmentType: "full_time", experienceLevel: "entry", educationLevel: "diploma", salaryMin: 700000, salaryMax: 1200000, skills: "Pharmacy, Dispensing, Inventory Management", isFeatured: false, views: 77, publishedAt: daysAgo(4) }), companyName: "Lakeview Health Centre", logoFileId: null, categoryName: "Health & Medical", categorySlug: "health-medical", applicationCount: 3 },
  { j: job({ id: 13, categoryId: 6, title: "Truck Driver", slug: "truck-driver-dodoma", location: "Dodoma", employmentType: "contract", experienceLevel: "mid", educationLevel: "certificate", salaryMin: 700000, salaryMax: 1300000, skills: "Driving, Road Safety, Vehicle Inspection", isFeatured: false, views: 145, publishedAt: daysAgo(2) }), companyName: "TransLink Logistics", logoFileId: null, categoryName: "Transport & Logistics", categorySlug: "transport-logistics", applicationCount: 10 },
  { j: job({ id: 14, categoryId: 4, title: "Primary School Teacher", slug: "primary-school-teacher-iringa", location: "Iringa", employmentType: "full_time", experienceLevel: "entry", educationLevel: "diploma", salaryMin: 500000, salaryMax: 900000, skills: "Teaching, Literacy, Classroom Management", isFeatured: false, views: 61, publishedAt: daysAgo(5) }), companyName: "Bright Future Academy", logoFileId: null, categoryName: "Education & Training", categorySlug: "education-training", applicationCount: 2 },
  { j: job({ id: 15, categoryId: 5, title: "Electrical Technician", slug: "electrical-technician-arusha", location: "Arusha", employmentType: "full_time", experienceLevel: "mid", educationLevel: "certificate", salaryMin: 800000, salaryMax: 1500000, skills: "Electrical Installation, Maintenance, Safety", isFeatured: false, views: 119, publishedAt: daysAgo(3) }), companyName: "Jengo Builders Ltd", logoFileId: null, categoryName: "Engineering", categorySlug: "engineering", applicationCount: 8 },
  { j: job({ id: 16, categoryId: 8, title: "Restaurant Supervisor", slug: "restaurant-supervisor-zanzibar", location: "Zanzibar", employmentType: "full_time", experienceLevel: "mid", educationLevel: "diploma", salaryMin: 900000, salaryMax: 1500000, skills: "Hospitality, Team Leadership, Customer Service", isFeatured: false, views: 88, publishedAt: daysAgo(2) }), companyName: "Zanzibar Pearl Hotel", logoFileId: null, categoryName: "Hospitality", categorySlug: "hospitality", applicationCount: 5 },
  { j: job({ id: 17, categoryId: 1, title: "Credit Officer", slug: "credit-officer-mwanza", location: "Mwanza", employmentType: "full_time", experienceLevel: "mid", educationLevel: "bachelor", salaryMin: 900000, salaryMax: 1700000, skills: "Credit Analysis, Customer Assessment, Reporting", isFeatured: false, views: 173, publishedAt: daysAgo(1) }), companyName: "Pamoja Microfinance", logoFileId: null, categoryName: "Accounting & Finance", categorySlug: "accounting-finance", applicationCount: 14 },
  { j: job({ id: 18, categoryId: 7, title: "Customer Service Agent", slug: "customer-service-agent-dar-es-salaam", location: "Dar es Salaam", employmentType: "contract", experienceLevel: "entry", educationLevel: "certificate", salaryMin: 500000, salaryMax: 900000, skills: "Customer Service, Communication, Problem Solving", isFeatured: false, views: 231, publishedAt: daysAgo(0) }), companyName: "KaziConnect Services", logoFileId: null, categoryName: "Sales & Marketing", categorySlug: "sales-marketing", applicationCount: 21 },
  { j: job({ id: 19, categoryId: 9, title: "Supermarket Cashier", slug: "supermarket-cashier-dar-es-salaam", location: "Dar es Salaam", employmentType: "full_time", experienceLevel: "entry", educationLevel: "certificate", salaryMin: 400000, salaryMax: 700000, skills: "Cash Handling, POS, Customer Service", isFeatured: false, views: 194, publishedAt: daysAgo(0) }), companyName: "Uzima Supermarket", logoFileId: null, categoryName: "Supermarket & Retail", categorySlug: "supermarket-retail", applicationCount: 18 },
  { j: job({ id: 20, categoryId: 9, title: "Store Attendant", slug: "store-attendant-arusha", location: "Arusha", employmentType: "full_time", experienceLevel: "entry", educationLevel: "certificate", salaryMin: 380000, salaryMax: 650000, skills: "Stocking, Shelving, Customer Assistance", isFeatured: false, views: 112, publishedAt: daysAgo(1) }), companyName: "Uzima Supermarket", logoFileId: null, categoryName: "Supermarket & Retail", categorySlug: "supermarket-retail", applicationCount: 9 },
  { j: job({ id: 21, categoryId: 9, title: "Stock & Inventory Controller", slug: "stock-inventory-controller-mwanza", location: "Mwanza", employmentType: "full_time", experienceLevel: "mid", educationLevel: "diploma", salaryMin: 700000, salaryMax: 1200000, skills: "Inventory Management, Stocktaking, Reporting", isFeatured: false, views: 83, publishedAt: daysAgo(2) }), companyName: "Neema Mart Ltd", logoFileId: null, categoryName: "Supermarket & Retail", categorySlug: "supermarket-retail", applicationCount: 6 },
  { j: job({ id: 22, categoryId: 9, title: "Supermarket Shift Supervisor", slug: "supermarket-shift-supervisor-zanzibar", location: "Zanzibar", employmentType: "full_time", experienceLevel: "mid", educationLevel: "diploma", salaryMin: 800000, salaryMax: 1400000, skills: "Team Leadership, Retail Operations, Customer Service", isFeatured: false, views: 76, publishedAt: daysAgo(1) }), companyName: "Neema Mart Ltd", logoFileId: null, categoryName: "Supermarket & Retail", categorySlug: "supermarket-retail", applicationCount: 5 },
];

export const demoFaqs = [
  { id: 1, question: "How much does KaziLink cost?", answer: "KaziLink gives yearly access. It unlocks verified job listings and alerts.", sortOrder: 1, isActive: true, createdAt: now },
  { id: 2, question: "Which payment methods are supported?", answer: "We support popular mobile money options including M-Pesa, Airtel Money, Mixx by Yas, and HaloPesa.", sortOrder: 2, isActive: true, createdAt: now },
  { id: 3, question: "Are the jobs verified?", answer: "Yes. Employers are reviewed and job listings are moderated before publication to help protect job seekers from scams.", sortOrder: 3, isActive: true, createdAt: now },
  { id: 4, question: "How long does my access last?", answer: "Your access runs for one year from activation.", sortOrder: 4, isActive: true, createdAt: now },
  { id: 5, question: "How do I apply for a job?", answer: "Create an account, unlock yearly access, then open any job listing and use the Apply button to submit your application.", sortOrder: 5, isActive: true, createdAt: now },
];

export const demoTestimonials = [
  { id: 1, name: "Asha M.", role: "Accountant, Dar es Salaam", quote: "I activated yearly access and kept getting real job updates. Within two weeks I landed interviews from verified employers.", isActive: true, sortOrder: 1, createdAt: now },
  { id: 2, name: "Joseph K.", role: "Driver, Arusha", quote: "No monthly fees and no fake posts. KaziLink made my job search simple and trustworthy.", isActive: true, sortOrder: 2, createdAt: now },
  { id: 3, name: "Neema S.", role: "Graduate, Mwanza", quote: "The alerts helped me apply early. I like that employers are verified before jobs go live.", isActive: true, sortOrder: 3, createdAt: now },
];

export const demoEmployers = [
  { name: "Mwananchi Traders Ltd" },
  { name: "TechSavvy Tanzania" },
  { name: "Kilimanjaro Supplies" },
  { name: "Lakeview Health Centre" },
  { name: "TransLink Logistics" },
  { name: "Bright Future Academy" },
  { name: "Jengo Builders Ltd" },
  { name: "Zanzibar Pearl Hotel" },
  { name: "Pamoja Microfinance" },
  { name: "KaziConnect Services" },
  { name: "Uzima Supermarket" },
  { name: "Neema Mart Ltd" },
];

export const demoMemberAvatars = [
  { fullName: "Asha M." },
  { fullName: "Joseph K." },
  { fullName: "Neema S." },
  { fullName: "David R." },
];
