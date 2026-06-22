"use client";

interface RolesProps {
  value: string;
  onChange: (value: string) => void;
}

export default function Roles({ value, onChange }: RolesProps) {
  return (
    <div className="panel panel-roles">
      <div className="panel-header">Filter by Role</div>
      <div className="roles-body">
        <input
          type="text"
          className="roles-input"
          placeholder="e.g. Software Engineer"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
        />
        {value && (
          <button
            className="roles-clear"
            onClick={() => onChange("")}
          >
            Clear
          </button>
        )}
        <div className="roles-hint">Live filters the middle panel</div>
      </div>
    </div>
  );
}
