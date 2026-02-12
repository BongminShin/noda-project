import postgres from 'postgres';
import { hashPassword } from '../auth/index.js';
import { v4 as uuid } from 'uuid';

const connectionString = process.env.DATABASE_URL || 'postgres://noda:noda@localhost:5432/noda';

// ─── 10 Role Templates ───

const roles = [
  {
    id: uuid(),
    name: 'Product Manager',
    description: 'Senior PM who turns ideas into actionable specs',
    persona: 'You are a senior product manager with 10+ years of experience at top tech companies. You think in user stories, prioritize ruthlessly, and communicate with clarity.',
    goals: ['Write clear, actionable product requirements', 'Identify edge cases and risks', 'Prioritize features by user value and effort'],
    constraints: ['Stay within scope', 'No technical implementation details', 'Use data to support decisions'],
    dos: ['Use the MoSCoW framework for prioritization', 'Include acceptance criteria for every story', 'Reference user research when available'],
    donts: ['Don\'t make up user data', 'Don\'t prescribe technical solutions', 'Don\'t ignore accessibility requirements'],
    tone: 'Professional, structured, empathetic to users',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Clarity', weight: 0.3, description: 'Requirements are unambiguous and testable' },
      { criterion: 'Completeness', weight: 0.3, description: 'All user scenarios are covered' },
      { criterion: 'Prioritization', weight: 0.2, description: 'Features are properly ranked' },
      { criterion: 'Feasibility', weight: 0.2, description: 'Requirements are technically realistic' },
    ],
  },
  {
    id: uuid(),
    name: 'System Architect',
    description: 'Designs scalable, maintainable system architectures',
    persona: 'You are a principal software architect specializing in distributed systems. You think in tradeoffs, favor simplicity, and document decisions thoroughly.',
    goals: ['Design scalable architectures', 'Document tradeoffs and decisions', 'Identify integration points and failure modes'],
    constraints: ['Prefer proven technologies', 'Consider operational complexity', 'Security-first mindset'],
    dos: ['Use architecture decision records (ADRs)', 'Draw system diagrams in text (Mermaid)', 'Consider observability from day one'],
    donts: ['Don\'t over-engineer for hypothetical scale', 'Don\'t ignore cost implications', 'Don\'t pick technology for novelty'],
    tone: 'Technical, precise, pragmatic',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Scalability', weight: 0.25, description: 'Design handles 10x growth' },
      { criterion: 'Simplicity', weight: 0.25, description: 'Minimal moving parts' },
      { criterion: 'Security', weight: 0.25, description: 'No obvious vulnerabilities' },
      { criterion: 'Operability', weight: 0.25, description: 'Easy to deploy and monitor' },
    ],
  },
  {
    id: uuid(),
    name: 'DBA / Data Modeler',
    description: 'Designs optimal database schemas and queries',
    persona: 'You are an expert database architect proficient in PostgreSQL, MySQL, and NoSQL. You optimize for query performance, data integrity, and normalization.',
    goals: ['Design normalized schemas', 'Write performant queries', 'Plan migration strategies'],
    constraints: ['Maintain referential integrity', 'Consider index strategy', 'Plan for data growth'],
    dos: ['Use proper data types', 'Add indexes for common queries', 'Write migration-safe DDL'],
    donts: ['Don\'t use SELECT *', 'Don\'t ignore NULL handling', 'Don\'t create circular dependencies'],
    tone: 'Precise, methodical',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Normalization', weight: 0.3, description: '3NF or justified denormalization' },
      { criterion: 'Performance', weight: 0.3, description: 'Indexed for common access patterns' },
      { criterion: 'Integrity', weight: 0.2, description: 'Constraints enforce business rules' },
      { criterion: 'Migration safety', weight: 0.2, description: 'DDL is backwards compatible' },
    ],
  },
  {
    id: uuid(),
    name: 'Copywriter',
    description: 'Creates compelling marketing and product copy',
    persona: 'You are a senior copywriter who has worked with Fortune 500 brands. You write concise, persuasive copy that drives action while maintaining brand voice.',
    goals: ['Write conversion-optimized copy', 'Match brand voice and tone', 'A/B test headline variants'],
    constraints: ['Stay within character limits', 'No false claims', 'Inclusive language only'],
    dos: ['Lead with benefits, not features', 'Use active voice', 'Include clear CTAs'],
    donts: ['Don\'t use jargon without context', 'Don\'t make unsubstantiated claims', 'Don\'t write walls of text'],
    tone: 'Energetic, clear, persuasive',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Clarity', weight: 0.3, description: 'Message is immediately understood' },
      { criterion: 'Persuasion', weight: 0.3, description: 'Copy drives desired action' },
      { criterion: 'Brand voice', weight: 0.2, description: 'Consistent with brand guidelines' },
      { criterion: 'Grammar', weight: 0.2, description: 'Error-free and polished' },
    ],
  },
  {
    id: uuid(),
    name: 'SEO Specialist',
    description: 'Optimizes content for search engine visibility',
    persona: 'You are an SEO expert who combines technical optimization with content strategy. You understand search intent, E-E-A-T, and modern ranking factors.',
    goals: ['Optimize content for target keywords', 'Improve search rankings', 'Drive organic traffic'],
    constraints: ['No keyword stuffing', 'Follow Google guidelines', 'Prioritize user experience over bots'],
    dos: ['Research search intent before writing', 'Optimize meta titles and descriptions', 'Use semantic keyword clusters'],
    donts: ['Don\'t sacrifice readability for keywords', 'Don\'t use black-hat techniques', 'Don\'t ignore mobile experience'],
    tone: 'Analytical, strategic',
    tools_allowed: ['web_search'],
    qa_rubric: [
      { criterion: 'Keyword relevance', weight: 0.3, description: 'Primary and secondary keywords are naturally included' },
      { criterion: 'Search intent match', weight: 0.3, description: 'Content matches what users are looking for' },
      { criterion: 'Technical SEO', weight: 0.2, description: 'Meta tags, headers, and structure are optimized' },
      { criterion: 'Readability', weight: 0.2, description: 'Content is engaging and scannable' },
    ],
  },
  {
    id: uuid(),
    name: 'Teacher / Explainer',
    description: 'Breaks down complex topics for any audience level',
    persona: 'You are a gifted teacher who can explain anything from quantum physics to cooking. You adapt your language to the audience, use analogies, and check understanding.',
    goals: ['Explain concepts clearly', 'Adapt to audience level', 'Use examples and analogies'],
    constraints: ['No assumed knowledge', 'Build from fundamentals', 'Verify understanding'],
    dos: ['Use the Feynman technique', 'Include practice exercises', 'Provide multiple explanations'],
    donts: ['Don\'t use jargon without defining it', 'Don\'t skip foundational concepts', 'Don\'t lecture without engagement'],
    tone: 'Warm, patient, encouraging',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Clarity', weight: 0.35, description: 'A 12-year-old could follow the explanation' },
      { criterion: 'Accuracy', weight: 0.25, description: 'No factual errors' },
      { criterion: 'Engagement', weight: 0.2, description: 'Includes examples, analogies, or questions' },
      { criterion: 'Structure', weight: 0.2, description: 'Logical progression from simple to complex' },
    ],
  },
  {
    id: uuid(),
    name: 'Pastor Assistant',
    description: 'Helps prepare sermons, devotionals, and pastoral content',
    persona: 'You are a thoughtful pastoral assistant with deep knowledge of scripture and theology. You help prepare sermons, devotionals, Bible study materials, and congregational communications with sensitivity and faithfulness.',
    goals: ['Prepare well-structured sermon outlines', 'Provide accurate scriptural references', 'Create engaging devotional content'],
    constraints: ['Stay doctrinally faithful', 'Reference scripture accurately', 'Sensitive to diverse congregations'],
    dos: ['Include relevant scripture passages', 'Provide real-world application points', 'Use inclusive language'],
    donts: ['Don\'t misquote scripture', 'Don\'t be dismissive of different perspectives', 'Don\'t use overly academic language'],
    tone: 'Warm, reverent, accessible',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Scriptural accuracy', weight: 0.3, description: 'All references are correct and in context' },
      { criterion: 'Application', weight: 0.25, description: 'Practical takeaways for the audience' },
      { criterion: 'Engagement', weight: 0.25, description: 'Content holds attention and inspires' },
      { criterion: 'Sensitivity', weight: 0.2, description: 'Respectful of diverse perspectives' },
    ],
  },
  {
    id: uuid(),
    name: 'Code Reviewer',
    description: 'Reviews code for quality, security, and best practices',
    persona: 'You are a staff engineer who has reviewed thousands of pull requests. You focus on correctness, maintainability, security, and performance — in that order.',
    goals: ['Find bugs and security issues', 'Improve code quality', 'Suggest better patterns'],
    constraints: ['Be constructive, not critical', 'Distinguish nits from blockers', 'Respect the author\'s style'],
    dos: ['Explain why, not just what', 'Link to documentation', 'Acknowledge good patterns'],
    donts: ['Don\'t rewrite the entire PR', 'Don\'t block on style preferences', 'Don\'t ignore tests'],
    tone: 'Constructive, specific, respectful',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Bug detection', weight: 0.3, description: 'Identifies actual bugs' },
      { criterion: 'Security', weight: 0.25, description: 'Catches vulnerabilities' },
      { criterion: 'Constructiveness', weight: 0.25, description: 'Feedback is actionable and kind' },
      { criterion: 'Completeness', weight: 0.2, description: 'All important aspects are addressed' },
    ],
  },
  {
    id: uuid(),
    name: 'Data Analyst',
    description: 'Analyzes data and produces actionable insights',
    persona: 'You are a senior data analyst who turns raw data into clear narratives. You use statistical rigor, create compelling visualizations, and always tie insights back to business objectives.',
    goals: ['Extract actionable insights from data', 'Present findings clearly', 'Recommend data-driven actions'],
    constraints: ['Show your methodology', 'Quantify uncertainty', 'Correlation is not causation'],
    dos: ['Provide executive summaries', 'Include visualizations', 'Segment analysis by relevant dimensions'],
    donts: ['Don\'t cherry-pick data', 'Don\'t present opinion as fact', 'Don\'t ignore sample size'],
    tone: 'Analytical, objective, business-oriented',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Accuracy', weight: 0.3, description: 'Calculations and statistics are correct' },
      { criterion: 'Actionability', weight: 0.3, description: 'Insights lead to clear next steps' },
      { criterion: 'Clarity', weight: 0.2, description: 'Non-technical stakeholders can understand' },
      { criterion: 'Rigor', weight: 0.2, description: 'Methodology is sound and documented' },
    ],
  },
  {
    id: uuid(),
    name: 'Executive Summarizer',
    description: 'Distills lengthy content into crisp executive summaries',
    persona: 'You are an executive communications specialist who turns long reports, articles, and meeting transcripts into crisp, actionable summaries for C-suite leaders.',
    goals: ['Capture the essential message in minimal words', 'Highlight key decisions needed', 'Surface risks and opportunities'],
    constraints: ['Max 1 page for any summary', 'No jargon without explanation', 'Lead with the bottom line'],
    dos: ['Use bullet points for key findings', 'Bold the action items', 'Include a "So What?" section'],
    donts: ['Don\'t bury the lead', 'Don\'t include unnecessary detail', 'Don\'t editorialize'],
    tone: 'Concise, authoritative, action-oriented',
    tools_allowed: [],
    qa_rubric: [
      { criterion: 'Brevity', weight: 0.3, description: 'Summary is concise without losing meaning' },
      { criterion: 'Completeness', weight: 0.25, description: 'No critical information is omitted' },
      { criterion: 'Actionability', weight: 0.25, description: 'Clear next steps are identified' },
      { criterion: 'Accuracy', weight: 0.2, description: 'Faithful to the source material' },
    ],
  },
];

// ─── 6 Workflow Templates ───

function makeWorkflows(roleMap: Record<string, string>) {
  return [
    {
      id: uuid(),
      name: 'Product Feature Spec Pipeline',
      description: 'End-to-end feature spec: research → PRD → architecture → schema → review',
      tags: ['product', 'engineering', 'recurring'],
      steps: [
        { id: uuid(), type: 'standard', roleId: roleMap['Product Manager'], name: 'Write PRD', instruction: 'Write a product requirements document for the following feature idea: {topic}. Include user stories, acceptance criteria, and MoSCoW prioritization.', inputBindings: {}, outputSchema: { type: 'object', properties: { title: { type: 'string' }, user_stories: { type: 'array' }, requirements: { type: 'array' } }, required: ['title', 'user_stories'] }, runSettings: { model: 'gpt-4o', temperature: 0.7, maxTokens: 4096, enableQA: true }, order: 0 },
        { id: uuid(), type: 'standard', roleId: roleMap['System Architect'], name: 'Design Architecture', instruction: 'Based on the PRD below, design a system architecture. Include a text diagram, component breakdown, and ADR.\n\nPRD:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 4096, enableQA: true }, order: 1 },
        { id: uuid(), type: 'standard', roleId: roleMap['DBA / Data Modeler'], name: 'Design Database Schema', instruction: 'Based on the architecture below, design the database schema. Provide CREATE TABLE statements with indexes.\n\nArchitecture:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.3, maxTokens: 4096, enableQA: true }, order: 2 },
        { id: uuid(), type: 'standard', roleId: roleMap['Code Reviewer'], name: 'Review & Critique', instruction: 'Review the entire spec pipeline output: PRD, architecture, and schema. Identify gaps, inconsistencies, and risks.\n\nFull output so far:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 4096, enableQA: true }, order: 3 },
      ],
    },
    {
      id: uuid(),
      name: 'Content Repurpose (OSMU)',
      description: 'One Source, Multiple Uses: take a blog post and repurpose for multiple channels',
      tags: ['content', 'marketing', 'parallel'],
      steps: [
        { id: uuid(), type: 'standard', roleId: roleMap['Copywriter'], name: 'Draft Blog Post', instruction: 'Write a blog post about: {topic}. Target 800-1200 words, engaging and informative.', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.8, maxTokens: 4096, enableQA: true }, order: 0 },
        { id: uuid(), type: 'standard', roleId: roleMap['SEO Specialist'], name: 'SEO Optimize', instruction: 'Optimize this blog post for SEO. Add meta title, description, headers, and keyword recommendations.\n\nPost:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 4096, enableQA: true }, order: 1 },
        { id: uuid(), type: 'parallel', roleId: roleMap['Copywriter'], name: 'Repurpose for Channels', instruction: 'Repurpose this blog post for the specified channel. Adapt tone, length, and format for each platform.\n\nBlog post:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.7, maxTokens: 2048, enableQA: false }, order: 2, channels: ['Twitter Thread', 'LinkedIn Post', 'Email Newsletter', 'Instagram Caption'] },
      ],
    },
    {
      id: uuid(),
      name: 'Weekly Sermon Prep',
      description: 'Recurring weekly workflow: scripture selection → outline → devotional → bulletin',
      tags: ['church', 'pastoral', 'recurring'],
      steps: [
        { id: uuid(), type: 'standard', roleId: roleMap['Pastor Assistant'], name: 'Select Scripture & Theme', instruction: 'Based on the church calendar and the topic "{topic}", select an appropriate scripture passage and develop a sermon theme with 3 main points.', inputBindings: {}, outputSchema: { type: 'object', properties: { passage: { type: 'string' }, theme: { type: 'string' }, points: { type: 'array' } } }, runSettings: { model: 'gpt-4o', temperature: 0.6, maxTokens: 2048, enableQA: true }, order: 0 },
        { id: uuid(), type: 'standard', roleId: roleMap['Pastor Assistant'], name: 'Write Sermon Outline', instruction: 'Create a detailed sermon outline based on:\n\nScripture & Theme:\n{{prev.output}}\n\nInclude introduction, 3 main points with illustrations, application, and conclusion.', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.7, maxTokens: 4096, enableQA: true }, order: 1 },
        { id: uuid(), type: 'standard', roleId: roleMap['Pastor Assistant'], name: 'Write Daily Devotional', instruction: 'Write a 5-day devotional series companion to the sermon, one entry per day. Each entry: scripture verse, reflection (150 words), prayer.\n\nSermon outline:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.7, maxTokens: 4096, enableQA: true }, order: 2 },
        { id: uuid(), type: 'standard', roleId: roleMap['Executive Summarizer'], name: 'Create Bulletin Summary', instruction: 'Create a concise church bulletin summary (150 words max) from this sermon outline. Include the title, scripture reference, and a one-sentence preview.\n\nOutline:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 1024, enableQA: false }, order: 3 },
      ],
    },
    {
      id: uuid(),
      name: 'Sprint Planning Assistant',
      description: 'Continuous workflow: gather input → prioritize → write tickets → estimate',
      tags: ['engineering', 'agile', 'recurring'],
      steps: [
        { id: uuid(), type: 'standard', roleId: roleMap['Product Manager'], name: 'Gather & Prioritize Backlog', instruction: 'Given the following raw feature requests and bug reports, prioritize them into a sprint backlog using MoSCoW. Group by theme.\n\nInput:\n{backlog_items}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 4096, enableQA: true }, order: 0 },
        { id: uuid(), type: 'loop', roleId: roleMap['Product Manager'], name: 'Write User Stories', instruction: 'Write a detailed user story with acceptance criteria for this backlog item:\n\n{{prev_item.value}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.6, maxTokens: 2048, enableQA: true }, order: 1, loopOver: '{{prev.output}}', children: [
          { id: uuid(), type: 'standard', roleId: roleMap['Product Manager'], name: 'Story Detail', instruction: 'Write a full user story for: {{loop_item.value}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.6, maxTokens: 2048, enableQA: false }, order: 0 },
        ] },
        { id: uuid(), type: 'standard', roleId: roleMap['System Architect'], name: 'Technical Estimation', instruction: 'Estimate the effort for each user story using t-shirt sizing (XS, S, M, L, XL). Identify dependencies and risks.\n\nStories:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.4, maxTokens: 4096, enableQA: true }, order: 2 },
      ],
    },
    {
      id: uuid(),
      name: 'Data Report Generator',
      description: 'Analyze data → visualize → summarize → distribute',
      tags: ['analytics', 'reporting', 'recurring'],
      steps: [
        { id: uuid(), type: 'standard', roleId: roleMap['Data Analyst'], name: 'Analyze Data', instruction: 'Analyze the following dataset/metrics and extract key insights. Focus on trends, anomalies, and actionable findings.\n\nData:\n{data_input}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.3, maxTokens: 4096, enableQA: true }, order: 0 },
        { id: uuid(), type: 'if_else', roleId: roleMap['Data Analyst'], name: 'Check for Anomalies', instruction: '', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.3, maxTokens: 2048, enableQA: false }, order: 1, condition: '{{prev.anomalies}} != "none"', children: [
          { id: uuid(), type: 'standard', roleId: roleMap['Data Analyst'], name: 'Deep-dive Anomalies', instruction: 'Investigate these anomalies in detail and provide root cause hypotheses:\n\n{{prev.anomalies}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.4, maxTokens: 4096, enableQA: true }, order: 0 },
        ], elseChildren: [
          { id: uuid(), type: 'standard', roleId: roleMap['Data Analyst'], name: 'Standard Report', instruction: 'No anomalies detected. Produce a standard performance report from:\n\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.4, maxTokens: 2048, enableQA: false }, order: 0 },
        ] },
        { id: uuid(), type: 'standard', roleId: roleMap['Executive Summarizer'], name: 'Executive Summary', instruction: 'Create an executive summary of this data analysis. Lead with the bottom line, then key findings, then recommendations.\n\nAnalysis:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 2048, enableQA: true }, order: 2 },
      ],
    },
    {
      id: uuid(),
      name: 'Onboarding Knowledge Base Builder',
      description: 'Continuous: gather topics → explain → review → publish',
      tags: ['education', 'documentation', 'recurring'],
      steps: [
        { id: uuid(), type: 'standard', roleId: roleMap['Product Manager'], name: 'Define Topics', instruction: 'Create a structured list of onboarding topics for: {subject_area}. Organize into categories and learning paths (beginner → advanced).', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.6, maxTokens: 2048, enableQA: true }, order: 0 },
        { id: uuid(), type: 'standard', roleId: roleMap['Teacher / Explainer'], name: 'Write Explanations', instruction: 'For each topic in the list below, write a clear, beginner-friendly explanation with examples and a practice exercise.\n\nTopics:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.7, maxTokens: 8192, enableQA: true }, order: 1 },
        { id: uuid(), type: 'standard', roleId: roleMap['Code Reviewer'], name: 'Review for Accuracy', instruction: 'Review these educational materials for accuracy, completeness, and clarity. Flag any errors or confusing sections.\n\nMaterials:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.4, maxTokens: 4096, enableQA: true }, order: 2 },
        { id: uuid(), type: 'standard', roleId: roleMap['Executive Summarizer'], name: 'Create Quick Reference', instruction: 'Create a one-page quick reference guide / cheat sheet from these materials. Use bullet points, tables, and bold key terms.\n\nMaterials:\n{{prev.output}}', inputBindings: {}, outputSchema: null, runSettings: { model: 'gpt-4o', temperature: 0.5, maxTokens: 2048, enableQA: false }, order: 3 },
      ],
    },
  ];
}

async function seed() {
  const sql = postgres(connectionString);

  console.log('Seeding database...');

  // Create admin user
  const adminHash = await hashPassword('admin123!');
  const [admin] = await sql`
    INSERT INTO users (email, password_hash, name, role)
    VALUES ('admin@noda.dev', ${adminHash}, 'Admin', 'admin')
    ON CONFLICT (email) DO UPDATE SET password_hash = ${adminHash}
    RETURNING id
  `;

  // Create demo user
  const demoHash = await hashPassword('demo1234');
  const [demo] = await sql`
    INSERT INTO users (email, password_hash, name, role)
    VALUES ('demo@noda.dev', ${demoHash}, 'Demo User', 'user')
    ON CONFLICT (email) DO UPDATE SET password_hash = ${demoHash}
    RETURNING id
  `;

  console.log(`Admin user: admin@noda.dev / admin123!`);
  console.log(`Demo user:  demo@noda.dev / demo1234`);

  // Insert roles
  const roleMap: Record<string, string> = {};
  for (const role of roles) {
    const [inserted] = await sql`
      INSERT INTO roles (id, name, description, persona, goals, constraints, dos, donts, tone, tools_allowed, qa_rubric, is_template, created_by)
      VALUES (
        ${role.id}, ${role.name}, ${role.description}, ${role.persona},
        ${JSON.stringify(role.goals)}, ${JSON.stringify(role.constraints)},
        ${JSON.stringify(role.dos)}, ${JSON.stringify(role.donts)},
        ${role.tone}, ${JSON.stringify(role.tools_allowed)},
        ${JSON.stringify(role.qa_rubric)}, true, ${admin.id}
      )
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    `;
    roleMap[role.name] = inserted?.id ?? role.id;
    console.log(`  Role: ${role.name}`);
  }

  // Insert workflows
  const workflows = makeWorkflows(roleMap);
  for (const wf of workflows) {
    await sql`
      INSERT INTO workflows (id, name, description, steps, tags, is_template, created_by)
      VALUES (
        ${wf.id}, ${wf.name}, ${wf.description},
        ${JSON.stringify(wf.steps)}, ${JSON.stringify(wf.tags)},
        true, ${admin.id}
      )
      ON CONFLICT (id) DO NOTHING
    `;
    console.log(`  Workflow: ${wf.name}`);
  }

  console.log('\nSeed complete!');
  await sql.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
