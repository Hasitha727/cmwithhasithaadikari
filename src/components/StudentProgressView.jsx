import React, { useState } from 'react';
import {
  TrendingUp,
  Award,
  CheckCircle2,
  BookOpen,
  FileText,
  ExternalLink,
  BarChart3,
  Clock,
  Sparkles,
} from 'lucide-react';

export default function StudentProgressView({ papers, submissions, currentUser, t, onSelectPaper, onBack }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const mySubs = submissions
    .filter((s) => s.studentIndex === currentUser.indexNo)
    .map((sub) => {
      const paper = papers.find((p) => p.id === sub.paperId);
      const totalMarks = paper?.totalMarks || 100;
      const pct = sub.marks !== null && sub.marks !== undefined
        ? Math.min(100, Math.max(0, Math.round((Number(sub.marks) / totalMarks) * 100)))
        : null;
      return {
        ...sub,
        paper,
        paperTitle: paper?.title || sub.paperId,
        paperCode: paper?.code || '',
        subject: paper?.subject || 'Combined Mathematics',
        totalMarks,
        pct,
      };
    });

  // Order oldest -> newest for trend line (IDs contain timestamp: sub-<ms>)
  const gradedChronological = mySubs
    .filter((s) => s.pct !== null)
    .sort((a, b) => (a.id > b.id ? 1 : -1));

  const calcSubjectAvg = (matcher) => {
    const matching = gradedChronological.filter((s) => matcher((s.subject || '').toLowerCase()));
    if (matching.length === 0) return null;
    const sum = matching.reduce((acc, s) => acc + s.pct, 0);
    return Math.round(sum / matching.length);
  };

  const pureAvg = calcSubjectAvg((subj) => subj.includes('pure'));
  const appliedAvg = calcSubjectAvg((subj) => subj.includes('applied'));
  const combinedAvg = calcSubjectAvg((subj) => subj.includes('combined') || (!subj.includes('pure') && !subj.includes('applied')));

  const overallAvg =
    gradedChronological.length > 0
      ? Math.round(gradedChronological.reduce((acc, s) => acc + s.pct, 0) / gradedChronological.length)
      : null;

  const bestScore =
    gradedChronological.length > 0
      ? Math.max(...gradedChronological.map((s) => s.pct))
      : null;

  // SVG Chart Geometry
  const chartW = 680;
  const chartH = 240;
  const padL = 44;
  const padR = 24;
  const padT = 24;
  const padB = 38;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const points = gradedChronological.map((item, idx) => {
    const x =
      gradedChronological.length === 1
        ? padL + plotW / 2
        : padL + (idx / (gradedChronological.length - 1)) * plotW;
    const y = padT + plotH - (item.pct / 100) * plotH;
    return { ...item, x, y };
  });

  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
        <span className="text-slate-900 dark:text-white font-extrabold">{t.progress.heading}</span>
        <button onClick={onBack} className="text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer">
          &larr; {t.assignment.backToPapers}
        </button>
      </div>

      {/* Hero Summary Card */}
      <div className="relative rounded-3xl bg-gradient-to-r from-[#1e3a8a] via-[#2563eb] to-[#0d9488] p-6 sm:p-7 text-white overflow-hidden shadow-lg shadow-indigo-900/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="relative z-10 space-y-1.5">
          <div className="inline-flex items-center space-x-1.5 text-[10px] font-black uppercase tracking-widest bg-white/15 border border-white/20 px-3 py-1 rounded-full">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{currentUser.name} &bull; {currentUser.indexNo}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">{t.progress.heading}</h2>
          <p className="text-xs sm:text-sm text-blue-100 max-w-2xl leading-relaxed">{t.progress.subtitle}</p>
        </div>

        <div className="relative z-10 flex items-center gap-3 shrink-0">
          <div className="px-4 py-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 text-center min-w-[100px]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100">{t.dashboard.statAverage}</div>
            <div className="text-2xl font-black font-mono mt-0.5">{overallAvg !== null ? `${overallAvg}%` : '-'}</div>
          </div>
          <div className="px-4 py-3 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 text-center min-w-[100px]">
            <div className="text-[10px] font-bold uppercase tracking-wider text-blue-100">{t.dashboard.statBest}</div>
            <div className="text-2xl font-black font-mono mt-0.5 text-amber-300">{bestScore !== null ? `${bestScore}%` : '-'}</div>
          </div>
        </div>
      </div>

      {/* Subject Averages */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: t.progress.pureAvgLabel, val: pureAvg, accent: 'text-indigo-600 dark:text-indigo-400', bg: 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200/70 dark:border-indigo-800/60', bar: 'bg-indigo-600' },
          { label: t.progress.appliedAvgLabel, val: appliedAvg, accent: 'text-teal-600 dark:text-teal-400', bg: 'bg-teal-50 dark:bg-teal-950/60 border-teal-200/70 dark:border-teal-800/60', bar: 'bg-teal-600' },
          { label: t.progress.combinedAvgLabel, val: combinedAvg, accent: 'text-violet-600 dark:text-violet-400', bg: 'bg-violet-50 dark:bg-violet-950/60 border-violet-200/70 dark:border-violet-800/60', bar: 'bg-violet-600' },
        ].map((card, idx) => (
          <div
            key={idx}
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">{card.label}</span>
              <span className={`w-8 h-8 rounded-xl border flex items-center justify-center ${card.bg} ${card.accent}`}>
                <BarChart3 className="w-4 h-4" />
              </span>
            </div>
            <div className={`text-2xl font-black font-mono ${card.val !== null ? card.accent : 'text-slate-400 dark:text-slate-600'}`}>
              {card.val !== null ? `${card.val}%` : t.progress.noDataYet}
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${card.bar}`}
                style={{ width: `${card.val ?? 0}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Marks Trend Line Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white flex items-center space-x-2">
            <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-200/80 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
            <span>{t.progress.chartTitle}</span>
          </h3>
          {hoveredIdx !== null && points[hoveredIdx] && (
            <div className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-mono">
              {points[hoveredIdx].paperCode || points[hoveredIdx].paperTitle}: {points[hoveredIdx].marks}/{points[hoveredIdx].totalMarks} ({points[hoveredIdx].pct}%)
            </div>
          )}
        </div>

        {points.length === 0 ? (
          <div className="py-12 text-center space-y-2.5 bg-slate-50/70 dark:bg-slate-800/40 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 mx-auto flex items-center justify-center">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="font-black text-sm text-slate-900 dark:text-white">{t.progress.chartEmptyTitle}</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">{t.progress.chartEmptyDesc}</p>
          </div>
        ) : (
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full min-w-[460px] h-auto select-none"
              role="img"
              aria-label={t.progress.chartTitle}
            >
              <defs>
                <linearGradient id="cmMarksAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines (0, 25, 50, 75, 100) */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = padT + plotH - (val / 100) * plotH;
                return (
                  <g key={val}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="currentColor"
                      className="text-slate-200 dark:text-slate-800"
                      strokeDasharray={val === 0 ? undefined : '4 4'}
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-slate-500 text-[10px] font-mono"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* Area Fill */}
              {points.length > 1 && <path d={areaPath} fill="url(#cmMarksAreaGrad)" />}

              {/* Line */}
              {points.length > 1 && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Data Points */}
              {points.map((p, idx) => {
                const isHovered = hoveredIdx === idx;
                return (
                  <g
                    key={p.id}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    onClick={() => p.paper && onSelectPaper(p.paper.id)}
                  >
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={isHovered ? 8 : 5.5}
                      className="fill-white dark:fill-slate-900 stroke-indigo-600 dark:stroke-indigo-400 transition-all"
                      strokeWidth="3"
                    />
                    <text
                      x={p.x}
                      y={p.y - 12}
                      textAnchor="middle"
                      className="fill-indigo-700 dark:fill-indigo-300 text-[11px] font-black font-mono"
                    >
                      {p.pct}%
                    </text>
                    <text
                      x={p.x}
                      y={chartH - 12}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono font-bold"
                    >
                      {p.paperCode || `#${idx + 1}`}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Complete Results & Teacher Feedback Table */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between">
          <h3 className="font-black text-sm sm:text-base text-slate-900 dark:text-white flex items-center space-x-2">
            <Award className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>{t.progress.historyTitle}</span>
          </h3>
          <span className="text-xs font-mono font-bold text-indigo-600 dark:text-indigo-400">
            {mySubs.length}
          </span>
        </div>

        {mySubs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400 dark:text-slate-500 font-medium">
            {t.progress.historyEmpty}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/80 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="p-4">{t.progress.colPaper}</th>
                  <th className="p-4">{t.progress.colSubject}</th>
                  <th className="p-4">{t.progress.colStatus}</th>
                  <th className="p-4">{t.progress.colMarks}</th>
                  <th className="p-4">{t.progress.colFeedback}</th>
                  <th className="p-4 text-right">{t.progress.colScript}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {mySubs.map((sub) => (
                  <tr key={sub.id} className="hover:bg-indigo-50/30 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => sub.paper && onSelectPaper(sub.paper.id)}
                        className="font-extrabold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 text-left transition cursor-pointer"
                      >
                        {sub.paperTitle}
                      </button>
                      <div className="text-[11px] font-mono text-slate-400 mt-0.5">{sub.submittedAt}</div>
                    </td>
                    <td className="p-4 text-slate-600 dark:text-slate-400 font-medium">
                      <span className="inline-flex items-center space-x-1">
                        <BookOpen className="w-3.5 h-3.5 text-indigo-500" />
                        <span>{sub.subject}</span>
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                        sub.status === 'ON_TIME'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : sub.status === 'DISQUALIFIED'
                          ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-200 dark:border-red-800'
                          : 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      }`}>
                        {sub.status === 'ON_TIME' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        <span>
                          {sub.status === 'ON_TIME'
                            ? t.grading.statusOnTime
                            : sub.status === 'DISQUALIFIED'
                            ? t.grading.statusDisqualified
                            : t.grading.statusLate}
                        </span>
                      </span>
                    </td>
                    <td className="p-4 font-mono">
                      {sub.pct !== null ? (
                        <div className="space-y-1 min-w-[90px]">
                          <div className="font-black text-emerald-600 dark:text-emerald-400">
                            {sub.marks}/{sub.totalMarks} ({sub.pct}%)
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${sub.pct}%` }} />
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500 italic">{t.progress.pendingGrade}</span>
                      )}
                    </td>
                    <td className="p-4 max-w-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {sub.feedback || '-'}
                    </td>
                    <td className="p-4 text-right">
                      {sub.filePath ? (
                        <a
                          href={sub.filePath}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/70 hover:bg-indigo-600 text-indigo-700 dark:text-indigo-300 hover:text-white border border-indigo-200 dark:border-indigo-800 font-bold text-xs transition"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{t.progress.viewFile}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
