import { useEffect, useRef, useState } from 'react';
import axios from 'axios';

function normalizeNextUrl(nextUrl) {
  if (!nextUrl) {
    return null;
  }

  if (nextUrl.startsWith('/transactions')) {
    return nextUrl;
  }

  try {
    const parsed = new URL(nextUrl);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [nextPageUrl, setNextPageUrl] = useState('/transactions');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const sentinelRef = useRef(null);
  const requestedUrlsRef = useRef(new Set());

  async function loadTransactions(url) {
    if (!url || loading || requestedUrlsRef.current.has(url)) {
      return;
    }

    setLoading(true);
    requestedUrlsRef.current.add(url);

    try {
      const response = await axios.get(url, {
        headers: {
          Accept: 'application/json',
        },
      });

      const payload = response.data || {};
      const incomingData = Array.isArray(payload.data) ? payload.data : [];
      const normalizedNext = normalizeNextUrl(payload?.links?.next);
      const page = payload?.meta?.page;
      const totalPages = payload?.meta?.totalPages;
      const reachedLastPage = Number.isFinite(page) && Number.isFinite(totalPages) && page >= totalPages;
      const safeNext = !normalizedNext || normalizedNext === url || requestedUrlsRef.current.has(normalizedNext)
        ? null
        : normalizedNext;

      setTransactions((current) => [...current, ...incomingData]);
      setNextPageUrl(reachedLastPage ? null : safeNext);
      setHasLoadedOnce(true);
      setError('');
    } catch (requestError) {
      setError(requestError?.message || 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTransactions('/transactions');
  }, []);

  useEffect(() => {
    const target = sentinelRef.current;

    if (!target || !nextPageUrl) {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;

        if (entry?.isIntersecting && nextPageUrl && !loading && !error) {
          loadTransactions(nextPageUrl);
        }
      },
      { rootMargin: '200px 0px' },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, [nextPageUrl, loading, error]);

  if (error) {
    return (
      <main className="page">
        <p className="status error">{error}</p>
      </main>
    );
  }

  return (
    <main className="page">
      <h1 className="title">Transactions</h1>

      <ul className="transactions-list">
        {transactions.map((transaction, index) => (
          <li className="transaction-item" key={`${transaction.transactionId || 'txn'}-${index}`}>
            <span className="item-row">
              <span className="item-label">Transaction ID:</span>
              <span className="item-value">{transaction.transactionId}</span>
            </span>
            <span className="item-row">
              <span className="item-label">Account:</span>
              <span className="item-value">{transaction.accountId}</span>
            </span>
            <span className="item-row">
              <span className="item-label">Type:</span>
              <span className="item-value">{transaction.creditDebitType}</span>
            </span>
            <span className="item-row">
              <span className="item-label">Amount:</span>
              <span className="item-value">
                {transaction.amount} {transaction.currency}
              </span>
            </span>
            <span className="item-row">
              <span className="item-label">Name:</span>
              <span className="item-value">{transaction.transactionName}</span>
            </span>
            <span className="item-row">
              <span className="item-label">Merchant:</span>
              <span className="item-value">{transaction.merchantName}</span>
            </span>
            <span className="item-row">
              <span className="item-label">Date:</span>
              <span className="item-value">{transaction.transacionDateTime || transaction.transactionDateTime}</span>
            </span>
          </li>
        ))}
      </ul>

      {!loading && hasLoadedOnce && transactions.length === 0 ? <p className="status">No transactions found.</p> : null}
      {loading ? <p className="status">Loading...</p> : null}
      {!loading && hasLoadedOnce && !nextPageUrl ? <p className="status">End of pagination.</p> : null}
      <div ref={sentinelRef} />
    </main>
  );
}