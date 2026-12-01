<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class OrganizationController extends Controller
{
    public function index(Request $request)
    {
        $query = Organization::query();

        // Search
        if ($request->filled('search')) {
            $search = $request->search;

            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('contact_person', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        // Status filter
        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        return response()->json(
            $query->latest()->paginate($request->integer('per_page', 10))
        );
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
            'address' => ['nullable', 'string'],
        ]);

        $organization = Organization::create($validated);

        return response()->json([
            'message' => 'Organization created successfully.',
            'data' => $organization,
        ], 201);
    }

    public function show(Organization $organization)
    {
        return response()->json([
            'data' => $organization,
        ]);
    }

    public function update(Request $request, Organization $organization)
    {
        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'contact_person' => ['nullable', 'string', 'max:255'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:30'],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
            'address' => ['nullable', 'string'],
        ]);

        $organization->update($validated);

        return response()->json([
            'message' => 'Organization updated successfully.',
            'data' => $organization->fresh(),
        ]);
    }

    public function destroy(Organization $organization)
    {
        $organization->delete();

        return response()->json([
            'message' => 'Organization deleted successfully.',
        ]);
    }


    public function bulkUpdateStatus(Request $request)
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['required', 'integer', 'distinct', 'exists:organizations,id'],
            'status' => ['required', 'in:active,suspended'],
        ]);

        $updated = Organization::whereIn('id', $validated['ids'])
            ->update(['status' => $validated['status']]);

        return response()->json([
            'message' => 'Organizations updated successfully.',
            'updated_count' => $updated,
        ]);
    }

    public function export()
    {
        $organizations = Organization::latest()->get();

        $filename = 'organizations-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($organizations) {
            $output = fopen('php://output', 'w');

            fputcsv($output, [
                'ID',
                'Name',
                'Contact Person',
                'Email',
                'Phone',
                'Status',
                'Address',
                'Created At',
            ]);

            foreach ($organizations as $organization) {
                fputcsv($output, [
                    $organization->id,
                    $organization->name,
                    $organization->contact_person,
                    $organization->email,
                    $organization->phone,
                    $organization->status,
                    $organization->address,
                    $organization->created_at,
                ]);
            }

            fclose($output);
        }, $filename, [
            'Content-Type' => 'text/csv',
        ]);
    }

}