-- B3 (MVP H8): schedule blocks for studios + equipment (additive, no edit old migrations).
CREATE TABLE studio_blocks (
    id uuid PRIMARY KEY,
    studio_id uuid NOT NULL,
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    reason text,
    created_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT studio_blocks_starts_before_ends CHECK (starts_at < ends_at)
);

CREATE INDEX studio_blocks_studio_id_starts_at_idx ON studio_blocks (studio_id, starts_at);

CREATE TABLE equipment_blocks (
    id uuid PRIMARY KEY,
    equipment_id uuid NOT NULL,
    quantity integer NOT NULL CONSTRAINT equipment_blocks_quantity_positive CHECK (quantity > 0),
    starts_at timestamptz NOT NULL,
    ends_at timestamptz NOT NULL,
    reason text,
    created_by uuid,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT equipment_blocks_starts_before_ends CHECK (starts_at < ends_at)
);

CREATE INDEX equipment_blocks_equipment_id_starts_at_idx ON equipment_blocks (equipment_id, starts_at);
