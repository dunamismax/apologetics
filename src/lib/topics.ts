// Registered topics. Each gets a page at /<topic>/ and a navigation link, and an
// essay lives at content/essays/<topic>/<slug>.md. Adding one is the owner's decision.
export interface TopicLink {
  label: string;
  href: string;
}

export interface TopicInfo {
  title: string;
  description: string;
  note?: string;
  passages?: readonly TopicLink[];
}

export const topics = {
  trinity: {
    title: 'The Trinity',
    description: 'Christians confess one God in three persons. The Father, Son and Holy Spirit each share the whole life of the one God. Why speak of God this way?',
    note: 'On the cross Jesus entrusts his spirit to his Father. When Stephen is dying, he entrusts his spirit to Jesus. Where is the Holy Spirit in that scene? Luke tells us that the Spirit fills the man who is praying.',
    passages: [
      { label: 'Luke 23:44–49', href: 'https://www.biblegateway.com/passage/?search=Luke+23%3A44-49&version=ESV' },
      { label: 'Acts 7:54–60', href: 'https://www.biblegateway.com/passage/?search=Acts+7%3A54-60&version=ESV' }
    ]
  },
  catholicism: {
    title: 'Catholicism',
    description: 'What authority did Jesus give Peter? Roman Catholics and other Christians read the same promises to him and disagree about what they mean for the church today.',
    note: 'At Jerusalem, Peter speaks up for Gentile believers. James weighs what he has heard against the prophets. The apostles and elders send their answer together. Who would have had the last word if they had disagreed?',
    passages: [
      { label: 'Matthew 16:13–23', href: 'https://www.biblegateway.com/passage/?search=Matthew+16%3A13-23&version=ESV' },
      { label: 'John 21:15–19', href: 'https://www.biblegateway.com/passage/?search=John+21%3A15-19&version=ESV' },
      { label: 'Acts 15:1–31', href: 'https://www.biblegateway.com/passage/?search=Acts+15%3A1-31&version=ESV' }
    ]
  }
} as const satisfies Record<string, TopicInfo>;

export type Topic = keyof typeof topics;

export const isTopic = (name: string): name is Topic => Object.hasOwn(topics, name);
