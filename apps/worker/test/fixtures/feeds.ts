export const RSS_FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Example AI Blog</title>
    <item>
      <title>Introducing Example Model 2</title>
      <link>https://www.example.com/blog/example-model-2/?utm_source=rss&amp;utm_medium=feed</link>
      <guid isPermaLink="false">post-123</guid>
      <pubDate>Tue, 15 Dec 2026 16:00:00 GMT</pubDate>
      <dc:creator>Research Team</dc:creator>
      <description>&lt;p&gt;Short teaser&lt;/p&gt;</description>
      <content:encoded><![CDATA[<p>Example Model 2 is <strong>faster</strong> &amp; cheaper.</p><script>track()</script>]]></content:encoded>
    </item>
    <item>
      <title>Item without link is dropped</title>
    </item>
  </channel>
</rss>`;

export const ATOM_FEED = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Example Weblog</title>
  <entry>
    <title>Notes on a new open-weights model</title>
    <link href="https://example.org/2026/Dec/15/open-weights/" rel="alternate"/>
    <link href="https://example.org/2026/Dec/15/open-weights/comments" rel="replies"/>
    <id>tag:example.org,2026:entry/1</id>
    <published>2026-12-15T10:00:00+00:00</published>
    <author><name>Jane Writer</name></author>
    <summary type="html">A &lt;em&gt;quick&lt;/em&gt; look.</summary>
  </entry>
</feed>`;

export const ARXIV_FEED = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry>
    <id>http://arxiv.org/abs/2612.01234v2</id>
    <published>2026-12-14T18:00:00Z</published>
    <title>Scaling Laws for
      Tiny Reasoners</title>
    <summary>We study how small models learn to reason.</summary>
    <author><name>A. Researcher</name></author>
    <author><name>B. Researcher</name></author>
    <link href="http://arxiv.org/abs/2612.01234v2" rel="alternate" type="text/html"/>
    <link title="pdf" href="http://arxiv.org/pdf/2612.01234v2" rel="related" type="application/pdf"/>
  </entry>
</feed>`;

export const TRENDING_HTML = `<!DOCTYPE html><html><body>
<div class="Box">
  <article class="Box-row">
    <h2 class="h3 lh-condensed">
      <a href="/acme/agent-kit" class="Link">
        <span class="text-normal">acme /</span>
        agent-kit
      </a>
    </h2>
    <p class="col-9 color-fg-muted my-1 pr-4">A toolkit for building AI agents.</p>
    <div class="f6 color-fg-muted mt-2">
      <span class="d-inline-block ml-0 mr-3">
        <span itemprop="programmingLanguage">Python</span>
      </span>
      <a href="/acme/agent-kit/stargazers" class="Link d-inline-block mr-3">
        <svg></svg>
        12,345
      </a>
      <a href="/acme/agent-kit/forks" class="Link d-inline-block mr-3">1,001</a>
      <span class="d-inline-block float-sm-right">
        <svg></svg>
        1,234 stars today
      </span>
    </div>
  </article>
  <article class="Box-row">
    <h2 class="h3 lh-condensed"><a href="/solo/tiny-llm">solo / tiny-llm</a></h2>
    <div class="f6 color-fg-muted mt-2">
      <a href="/solo/tiny-llm/stargazers">87</a>
      <span class="d-inline-block float-sm-right">1 star today</span>
    </div>
  </article>
</div>
</body></html>`;
