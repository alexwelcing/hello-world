#pragma once
// Permille units. The field is derived, never a second writable inventory.
typedef struct {int water,stress,lift;} Soil;
int county_sky(int index,int day);
Soil field_soil(int index,int day);
int straw_lots(int index,int day,int i,int j);
