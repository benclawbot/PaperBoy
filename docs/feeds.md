# Source selection and RSS handling

Validated on 29 September 2026. All twelve endpoints returned parseable feeds in the publisher audit. This is a point-in-time transport and metadata check, not a guarantee of future availability or editorial accuracy.

| Source | Role | Initially followed | Notes |
| --- | --- | --- | --- |
| [MIT Technology Review](https://www.technologyreview.com/topic/artificial-intelligence/feed/) | AI reporting and analysis | Yes | Research and societal effects; some full stories require a subscription. Explicit sponsored entries excluded. |
| [Simon Willison](https://simonwillison.net/atom/everything/) | Expert analysis | Yes | Practical investigations of language models and developer tools. Individual perspective. |
| [The Verge](https://www.theverge.com/rss/index.xml) | Technology reporting | Yes | Broad technology and digital culture; rich photography; includes product/deal coverage. |
| [Ars Technica](https://feeds.arstechnica.com/arstechnica/index) | Technical journalism | Yes | Computing, security and science with technical depth. |
| [BBC Technology](https://feeds.bbci.co.uk/news/technology/rss.xml) | Broad reporting | Yes | Concise summaries, international context and image metadata. |
| [CoinDesk](https://www.coindesk.com/arc/outboundfeeds/rss/) | Crypto journalism | Yes | Markets, regulation and infrastructure; owned by Bullish; includes commentary. |
| [Decrypt](https://decrypt.co/feed) | Crypto and Web3 reporting | Yes | Strong visual metadata, plus broader AI and gaming coverage. |
| [Hugging Face](https://huggingface.co/blog/feed.xml) | Primary company source | No | Engineering and model updates; company perspective; limited feed imagery. |
| [Ethereum Foundation](https://blog.ethereum.org/en/feed.xml) | Primary protocol source | No | Original research and ecosystem updates. |
| [OpenAI](https://openai.com/news/rss.xml) | Primary company source | No | Official announcements and research; company perspective; limited feed imagery. |
| [TechCrunch AI](https://techcrunch.com/category/artificial-intelligence/feed/) | AI business reporting | No | Startups and product launches; limited image metadata in audited feed. |
| [WIRED](https://www.wired.com/feed/rss) | Technology, science and society | No | Broad coverage alongside products; some full stories are paywalled. |

Direct publisher feeds are preferred over scraped aggregators. Reporting and primary announcements are labelled separately so the reader can balance their perspectives. Pause, remove, recategorize or supplement them with custom HTTPS feeds.

## Retrieval and selection

1. Fetch on the server to avoid browser CORS restrictions. Validate public HTTPS destinations and redirects; enforce a ten-second timeout, four-hop redirect limit and two-megabyte response limit.
2. Parse RSS, Atom or RDF. Reject malformed XML and DTD/entity declarations. Strip markup and scripts from excerpts.
3. Extract original links, dates, authors and image metadata, including encoded Atom content. More stories and previews resolve missing Open Graph or Twitter images from the article page and download validated raster images through the server. Downloads enforce public HTTPS redirects, a ten-second deadline and a five-megabyte cap. Successful images use a one-day cache and persist their URLs across feed refreshes; unavailable images retain source-labelled fallbacks.
4. Remove tracking parameters and repeated canonical URLs or normalized matching headlines. This is exact deduplication, not semantic event clustering.
5. Exclude explicit sponsored, partner-content, advertorial and press-release categories, and coupon/promo-code titles. Unlabelled advertising may remain.
6. Balance freshness and interests and limit concentration in the first fifteen stories. A feed’s assigned topic supplies the base category; AI headlines in technology feeds can receive an AI category.

Website discovery follows published RSS/Atom link tags. PaperBoy does not scrape full articles or bypass subscriptions. Follow up to 35 feeds; each contributes at most 45 stories per refresh and the ranked edition is capped at 240.

Topics are account-specific and editable, including the initial three. Up to 20 topic names are supported. Adding a topic searches Feedly's public feed directory, then checks candidate feeds for valid articles and rejects feeds whose dated content is older than 180 days. Up to five verified suggestions are shown; follow the sources you want. The topic name is sent to the directory; account identity and reading history are not. A failed search leaves the topic available for retry or a manual feed URL. Removing a topic unfollows its feeds and preserves saved story snapshots.

## Editorial limits

Feed validation is not fact-checking. Crypto feeds can contain market opinions and promotional coverage; company blogs have commercial perspectives. The catalog is a diverse starting mix with reader-controlled sources. Semantic clustering, mute rules and OPML import are future possibilities, not current capabilities.
