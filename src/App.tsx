import React, { useState, useMemo, useEffect, useRef } from 'react';
import './App.css';
import toast, { Toaster } from 'react-hot-toast';

type RequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

interface RequestItem {
  id: number;
  user: string;
  status: RequestStatus;
}

const ITEMS_PER_PAGE = 10;
const CONCURRENCY_LIMIT = 10;
const BATCH_SIZE = 10;

const App: React.FC = () => {
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [currentData, setCurrentData] = useState<RequestItem[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageInput, setPageInput] = useState<string>('1');

  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);

  const requestsRef = useRef<RequestItem[]>(requests);

  const queueRef = useRef<number[]>([]);
  const processingRef = useRef(false);

  useEffect(() => {
    getData();
    setCurrentPage(1);
  }, []);

  useEffect(() => {
    getDataByPage().then(data => {
      setCurrentData(data);
    });
  }, [currentPage]);

  useEffect(() => {
    requestsRef.current = requests;
  }, [requests]);

  useEffect(() => {
    setPageInput(String(currentPage));
  }, [currentPage]);

  useEffect(() => {
    if (!processingRef.current) return;

    const visibleIds = currentData.map(item => item.id);
    reprioritizeQueue(visibleIds);
  }, [currentData, processingRef]);

  const getData = () => {
    fetch(`http://localhost:3001/ids`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json"
      },
    }).then(resp => resp.json()).then(data => {
      setRequests(data);
    });
  };

  const getDataByPage = async () => {
    return await fetch(`http://localhost:3001/ids?_page=${currentPage}&_limit=${ITEMS_PER_PAGE}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json"
      },
    }).then(resp => resp.json());
  };

  const stats = useMemo(() => {
    return {
      total: requests.length,
      approved: requests.filter((r) => r.status === 'APPROVED').length,
      rejected: requests.filter((r) => r.status === 'REJECTED').length,
      pending: requests.filter((r) => r.status === 'PENDING').length,
    };
  }, [requests]);

  const totalPages = Math.ceil(requests.length / ITEMS_PER_PAGE);

  const handleReset = async () => {
    setCurrentPage(1);
    setProgress(0);
    const approvedIds = requests.filter(r => r.status !== 'PENDING').map(r => r.id);

    setIsProcessing(true);
    await handleApproveAll(approvedIds, 'PENDING');
    setIsProcessing(false);

    toast.success('All requests processed successfully!');
  };

  const fakeAPICall = async (id: number, status: RequestStatus): Promise<{ id: number; status: string }> => {
    return fetch(`http://localhost:3001/ids/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ status: status })
    }).then(resp => resp.json());
  };

  const handleStatusChange = async (id: number, newStatus: RequestStatus) => {
    const res: { id: number; status: string } = await fakeAPICall(id, newStatus);
    if (res.status === 'APPROVED' || res.status === 'REJECTED' || res.status === 'PENDING') {
      setRequests((prev) =>
        prev.map((req) => (req.id === id ? { ...req, status: newStatus } : req))
      );
      setCurrentData((prev) =>
        prev.map((req) => (req.id === id ? { ...req, status: newStatus } : req))
      );
    } else {
      alert(`Failed to update request ID ${id}.`);
    }
  };

  const handleApproveAll = (idList: number[], newStatus: RequestStatus) => {
    let activeRequests = 0;
    let completedCount = 0;
    const total = idList.length;

    queueRef.current = [...idList];
    processingRef.current = true;
    const updates = new Map<number, RequestStatus>();

    return new Promise<void>((resolve) => {
      const processNext = async () => {
        if (queueRef.current.length === 0 && activeRequests === 0) {
          flushUpdates(updates);
          resolve();
          return;
        }

        if (queueRef.current.length === 0) return;
        if (activeRequests >= CONCURRENCY_LIMIT) return;

        const id = queueRef.current.shift()!;
        activeRequests++;

        try {
          const res = await fakeAPICall(id, newStatus);
          if (res.status === 'APPROVED' || res.status === 'REJECTED' || res.status === 'PENDING') {
            updates.set(id, newStatus);
            setCurrentData((prev) =>
              prev.map((req) =>
                req.id === id ? { ...req, status: newStatus } : req
              )
            );
          }
        } catch (err) {
        } finally {
          activeRequests--;
          completedCount++;

          setProgress(Math.floor((completedCount / total) * 100));

          if (updates.size >= BATCH_SIZE + Math.floor(Math.random() * BATCH_SIZE)) {
            flushUpdates(updates);
            updates.clear();
          }
          if (processingRef.current) processNext();
        }
      };

      for (let i = 0; i < CONCURRENCY_LIMIT; i++) {
        if (processingRef.current) processNext();
      }
    });
  };

  const flushUpdates = (updates: Map<number, RequestStatus>) => {
    if (updates.size === 0) return;

    const next = requestsRef.current.map((req: any) =>
      updates.has(req.id)
        ? { ...req, status: updates.get(req.id)! }
        : req
    );

    requestsRef.current = next;
    setRequests(next);
  };

  const applyPageInput = () => {
    const page = Number(pageInput);

    if (Number.isNaN(page)) {
      setPageInput(String(currentPage));
      return;
    }

    if (page < 1) {
      setCurrentPage(1);
    } else if (page > totalPages) {
      setCurrentPage(totalPages);
    } else {
      setCurrentPage(page);
    }
  };

  const reprioritizeQueue = (priorityIds: number[]) => {
    if (!processingRef.current) return;

    const set = new Set(priorityIds);

    const priority: number[] = [];
    const rest: number[] = [];

    for (const id of queueRef.current) {
      if (set.has(id)) {
        priority.push(id);
      } else {
        rest.push(id);
      }
    }

    queueRef.current = [...priority, ...rest];
  };

  return (
    <div className="container">
      <header className="header">
        <h3>Approval Dashboard</h3>
      </header>

      <div className="stats-grid">
        <div className="card stat-card">
          <h3>Total</h3>
          <p>{stats.total.toLocaleString()}</p>
        </div>

        <div className="card stat-card pending">
          <h3>Pending</h3>
          <p>{stats.pending.toLocaleString()}</p>
        </div>

        <div className="card stat-card approved">
          <h3>Approved</h3>
          <p>{stats.approved.toLocaleString()}</p>
        </div>
      </div>

      <div className="controls-area">
        <div className="button-group">
          <button
            onClick={async () => {
              setProgress(0);
              setIsProcessing(true);
              const pendingIds = requests
                .filter(r => r.status !== 'APPROVED')
                .map(r => r.id);
              await handleApproveAll(pendingIds, 'APPROVED');
              setIsProcessing(false);

              toast.success('All requests processed successfully!');
            }}
            disabled={isProcessing || stats.pending === 0}
            className="btn btn-primary"
          >
            {isProcessing ? 'Processing…' : 'Approve all'}
          </button>

          <button
            onClick={handleReset}
            disabled={isProcessing}
            className="btn btn-secondary"
          >
            Reset
          </button>
        </div>

        {isProcessing && (
          <div className="progress-container">
            <div className="progress-label">
              <span>Processing...</span>
              <div style={{ display: 'flex', gap: '12px' }}>
                <span>{progress}%</span>
                <span
                  onClick={() => {
                    processingRef.current = false;
                    setIsProcessing(false);
                  }}
                  style={{ cursor: 'pointer' }}
                >
                  ✕
                </span>
              </div>
            </div>
            <div className="progress-bar-bg">
              <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
            </div>
          </div>
        )}
      </div>

      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>User</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {currentData.map(req => (
              <tr key={req.id}>
                <td>{req.id}</td>
                <td>{`User_${req.id}`}</td>
                <td>
                  <div style={{ display: 'flex', justifyContent: 'flex-start', width: '0px' }}>
                    <p className={`badge ${req.status.toLowerCase()}`}>
                      {req.status}
                    </p>
                  </div>
                </td>
                <td>
                  {req.status === 'PENDING' && (
                    <div className="action-buttons">
                      <button
                        onClick={() => handleStatusChange(req.id, 'APPROVED')}
                        className="btn-icon approve"
                      >
                        ✓
                      </button>
                      <button
                        onClick={() => handleStatusChange(req.id, 'REJECTED')}
                        className="btn-icon reject"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="pagination">
        <button
          onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
          disabled={currentPage === 1}
        >
          ◀
        </button>

        <span>
          Page{' '}
          <input
            type="number"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={applyPageInput}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                applyPageInput();
                (e.target as HTMLInputElement).blur();
              }
            }}
            style={{
              width: '60px',
              height: '32px',
              textAlign: 'center',
              background: 'rgba(255, 255, 255, 0.06)',
              color: '#e5e7eb',
              border: 'none',
              borderRadius: '8px',
            }}
          />{' '}
          of {totalPages}
        </span>

        <button
          onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
          disabled={currentPage === totalPages}
        >
          ▶
        </button>
      </div>

      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#020617',
            color: '#e5e7eb',
            border: '1px solid rgba(255,255,255,0.1)',
          },
          duration: 3000,
        }}
      />

    </div >
  );
};

export default App;
