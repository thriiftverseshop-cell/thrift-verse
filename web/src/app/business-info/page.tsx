import PageLayout from '@/_components/common/PageLayout';

export const metadata = {
  title: 'Business Information | व्यवसाय विवरण | Thriftverse',
  description:
    'Official business registration details for Thriftverse as registered under Nepal e-Commerce regulations.',
};

interface DetailRow {
  labelNp: string;
  labelEn: string;
  value: string;
}

const businessDetails: DetailRow[] = [
  {
    labelNp: 'व्यवसायको दर्ता नं.',
    labelEn: 'Business Registration No.',
    value: '२६४८९.०८२.८३',
  },
  {
    labelNp: 'दर्ता निकाय',
    labelEn: 'Registering Authority',
    value: 'घरेलु तथा साना उद्योग कार्यालय, रुपन्देही',
  },
  {
    labelNp: 'स्थायी लेखा नं. (PAN)',
    labelEn: 'PAN No.',
    value: '१३८३३४५८५',
  },
  {
    labelNp: 'ठेगाना',
    labelEn: 'Registered Address',
    value: 'बुटवल-११, देवीनगर',
  },
  {
    labelNp: 'गुनासो सुनवाई गर्ने व्यक्ति',
    labelEn: 'Grievance / Complaint Officer',
    value: 'Binod Khatri',
  },
  {
    labelNp: 'गुनासो सम्पर्क नं.',
    labelEn: 'Complaint Contact No.',
    value: '९८१५४३८९१९',
  },
];

export default function BusinessInfoPage() {
  return (
    <PageLayout
      title="Business Information"
      description="व्यवसाय विवरण - Official registration details of Thriftverse as required under Nepal e-Commerce regulations."
    >
      <div className="mx-auto max-w-3xl py-8">
        <p className="text-primary/80 mb-8 leading-relaxed">
          Thriftverse is a duly registered business in Nepal. The following are
          our official registration details, published in accordance with the
          requirements of the Nepal e-Commerce (Electronic Commerce) rules.
        </p>

        <div className="bg-surface border-border overflow-hidden rounded-2xl border">
          <dl className="divide-border divide-y">
            {businessDetails.map((row) => (
              <div
                key={row.labelEn}
                className="grid gap-1 px-6 py-5 sm:grid-cols-3 sm:gap-4"
              >
                <dt className="sm:col-span-1">
                  <span className="text-primary block text-sm font-semibold">
                    {row.labelNp}
                  </span>
                  <span className="text-primary/50 block text-xs">
                    {row.labelEn}
                  </span>
                </dt>
                <dd className="text-primary/90 text-base font-medium sm:col-span-2">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="bg-accent-1/10 border-accent-1/20 mt-8 rounded-xl border p-6">
          <p className="text-primary/80 text-sm leading-relaxed">
            <strong>गुनासो / Grievance:</strong> कुनै पनि गुनासो वा सुझावको लागि
            माथि उल्लेखित सम्पर्क नम्बरमा सम्पर्क गर्नुहोस्। For any complaints or
            concerns, please contact our grievance officer{' '}
            <strong>Binod Khatri</strong> at{' '}
            <a
              href="tel:+9779815438919"
              className="text-secondary font-semibold hover:underline"
            >
              ९८१५४३८९१९ (+977 9815438919)
            </a>
            .
          </p>
        </div>
      </div>
    </PageLayout>
  );
}
