"use client";

import { useState } from "react";
import { AlertTriangleIcon, CheckCircleIcon } from "@/components/Icons";
import {
  formatClassDivision,
  formatPlaceDistrict,
  formatVerificationStatusLabel,
  getStudentInitials,
  type VerificationSuccessPayload,
} from "@/lib/verification-api";

interface StudentPhotoProps {
  photoUrl: string | null;
  fullName: string;
}

function StudentPhoto({ photoUrl, fullName }: StudentPhotoProps) {
  const [failed, setFailed] = useState(false);
  const initials = getStudentInitials(fullName);
  const showImage = Boolean(photoUrl) && !failed;

  return (
    <div className="relative h-36 w-28 sm:h-40 sm:w-32 shrink-0 overflow-hidden rounded-2xl border-2 border-slate-200/90 bg-gradient-to-br from-[#0B1D33] to-[#1E3E66] shadow-[0_10px_28px_-12px_rgba(11,29,51,0.42)]">
      {showImage && photoUrl ? (
        <img
          src={photoUrl}
          alt={fullName}
          referrerPolicy="no-referrer"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <div
          className="flex h-full w-full select-none items-center justify-center text-2xl sm:text-3xl font-bold tracking-wider text-white/95"
          aria-hidden="true"
        >
          {initials}
        </div>
      )}
    </div>
  );
}

interface DetailRow {
  label: string;
  value: string;
  tabular?: boolean;
}

interface VerificationCardProps {
  payload: VerificationSuccessPayload;
}

export function VerificationCard({ payload }: VerificationCardProps) {
  const { verified, verificationStatus, institution, student } = payload;
  const statusLabel = formatVerificationStatusLabel(verificationStatus);
  const classDivision = formatClassDivision(student.className, student.division);
  const placeDistrict = formatPlaceDistrict(
    student.location,
    student.place,
    student.district,
  );

  const details: DetailRow[] = [];
  if (classDivision) {
    details.push({ label: "Class & Division", value: classDivision });
  }
  if (student.academicYear) {
    details.push({
      label: "Academic Year",
      value: student.academicYear,
      tabular: true,
    });
  }
  if (student.sprStudentId) {
    details.push({
      label: "SPR ID",
      value: student.sprStudentId,
      tabular: true,
    });
  }
  if (student.schoolName) {
    details.push({ label: "School Name", value: student.schoolName });
  }
  if (placeDistrict) {
    details.push({ label: "Place / District", value: placeDistrict });
  }

  return (
    <article
      aria-label="Student verification card"
      className="mk-fade-up overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_20px_54px_-24px_rgba(11,29,51,0.24)]"
    >
      {verified ? (
        <div className="flex items-center justify-between gap-3 border-b border-emerald-200/80 bg-emerald-50/95 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 text-emerald-800">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm">
              <CheckCircleIcon className="h-4 w-4" />
            </span>
            <span className="font-display text-sm sm:text-[15px] font-bold tracking-tight">
              Verified Student
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-300/80 bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-700">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              aria-hidden="true"
            />
            {statusLabel}
          </span>
        </div>
      ) : (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-5 py-3.5 sm:px-6"
        >
          <div className="flex items-center gap-2.5 text-amber-900">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white shadow-sm">
              <AlertTriangleIcon className="h-4 w-4" />
            </span>
            <span className="font-display text-sm sm:text-[15px] font-bold tracking-tight">
              Status: {statusLabel}
            </span>
          </div>
          <span className="inline-flex shrink-0 items-center rounded-full border border-amber-300 bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] text-amber-800">
            {statusLabel}
          </span>
        </div>
      )}

      {/* Identity hero */}
      <div className="flex flex-col items-center px-6 pt-7 pb-6 text-center sm:px-8">
        <StudentPhoto
          key={student.photoUrl ?? "initials-only"}
          photoUrl={student.photoUrl}
          fullName={student.fullName}
        />

        <h1 className="mt-5 font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B1D33] leading-snug break-words max-w-full">
          {student.fullName}
        </h1>

        {classDivision && (
          <p className="mt-1.5 text-sm font-medium text-slate-600">
            {classDivision}
          </p>
        )}
      </div>

      {/* Verified details list */}
      {details.length > 0 && (
        <dl className="divide-y divide-slate-100 border-t border-slate-100 px-6 sm:px-8">
          {details.map((row) => (
            <div
              key={row.label}
              className="flex flex-col gap-0.5 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
            >
              <dt className="text-xs font-semibold uppercase tracking-[0.06em] text-slate-500 shrink-0">
                {row.label}
              </dt>
              <dd
                className={`text-sm font-semibold text-[#0B1D33] sm:text-right break-words ${
                  row.tabular ? "tabular-nums" : ""
                }`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {/* Institution label strip */}
      <div className="border-t border-slate-200/70 bg-[#0B1D33]/[0.03] px-6 py-3.5 text-center sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#0B1D33]/80">
          {institution}
        </p>
      </div>
    </article>
  );
}
